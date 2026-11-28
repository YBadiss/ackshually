// After an upload: waits for App Store Connect to process the build, makes sure internal testers get it, and
// prints the latest builds. App Store Connect API, JWT signed with the team's API key (never printed).
//
//   swift .github/scripts/testflight-build.swift <bundle-id> <marketing-version> <build-number>
//   env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (the .p8)
//
// Internal testers: every internal group with "access to all builds" gets the build by itself; any other internal
// group gets it added. With no internal group at all, it creates one ("Team", all builds) and adds the team's App
// Store Connect users to it as testers (their addresses go from the API to the API, never to the log).
import CryptoKit
import Foundation

let args = CommandLine.arguments
guard args.count == 4 else { fail("usage: testflight-build.swift <bundle-id> <marketing-version> <build-number>") }
let (bundleID, marketingVersion, buildNumber) = (args[1], args[2], args[3])
let env = ProcessInfo.processInfo.environment
guard let keyID = env["ASC_KEY_ID"], let issuer = env["ASC_ISSUER_ID"], let keyPath = env["ASC_KEY_PATH"] else {
    fail("ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH must be set")
}

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("error: \(message)\n".utf8))
    exit(1)
}

func base64url(_ data: Data) -> String {
    data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
        .replacingOccurrences(of: "=", with: "")
}

func token() throws -> String {
    let key = try P256.Signing.PrivateKey(pemRepresentation: String(contentsOfFile: keyPath, encoding: .utf8))
    let header = ["alg": "ES256", "kid": keyID, "typ": "JWT"]
    let now = Int(Date().timeIntervalSince1970)
    let claims: [String: Any] = ["iss": issuer, "iat": now, "exp": now + 15 * 60, "aud": "appstoreconnect-v1"]
    let signingInput = base64url(try JSONSerialization.data(withJSONObject: header)) + "."
        + base64url(try JSONSerialization.data(withJSONObject: claims))
    let signature = try key.signature(for: Data(signingInput.utf8)).rawRepresentation
    return signingInput + "." + base64url(signature)
}

typealias JSON = [String: Any]

func call(_ method: String, _ path: String, body: JSON? = nil) async throws -> JSON {
    var request = URLRequest(url: URL(string: "https://api.appstoreconnect.apple.com" + path)!)
    request.httpMethod = method
    request.setValue("Bearer \(try token())", forHTTPHeaderField: "Authorization")
    if let body {
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
    }
    let (data, response) = try await URLSession.shared.data(for: request)
    let status = (response as! HTTPURLResponse).statusCode
    guard (200..<300).contains(status) else {
        // Error bodies name the problem (codes and titles), not credentials.
        let errors = ((try? JSONSerialization.jsonObject(with: data)) as? JSON)?["errors"] as? [JSON] ?? []
        let detail = errors.map { "\($0["code"] ?? "") \($0["title"] ?? "") \($0["detail"] ?? "")" }.joined(separator: "; ")
        throw NSError(domain: "ASC", code: status, userInfo: [NSLocalizedDescriptionKey: "\(method) \(path.split(separator: "?")[0]) → \(status) \(detail)"])
    }
    return data.isEmpty ? [:] : (try JSONSerialization.jsonObject(with: data) as? JSON ?? [:])
}

func items(_ json: JSON) -> [JSON] { json["data"] as? [JSON] ?? [] }
func attributes(_ item: JSON) -> JSON { item["attributes"] as? JSON ?? [:] }
// Query values here are bundle IDs and version numbers: keep letters, digits, dots and dashes as they are.
func q(_ s: String) -> String { s.addingPercentEncoding(withAllowedCharacters: CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_"))! }

func run() async throws {
    guard let app = items(try await call("GET", "/v1/apps?filter[bundleId]=\(q(bundleID))")).first,
          let appID = app["id"] as? String else {
        let visible = items(try await call("GET", "/v1/apps?limit=50")).compactMap { attributes($0)["bundleId"] as? String }
        fail("no App Store Connect app for \(bundleID); this key sees: \(visible.isEmpty ? "no apps" : visible.joined(separator: ", "))")
    }

    // 1. Wait for the uploaded build to show up and finish processing (usually 5–15 minutes).
    let deadline = Date().addingTimeInterval(40 * 60)
    var buildID: String?
    var state = "not visible yet"
    while Date() < deadline {
        let found = items(try await call("GET", "/v1/builds?filter[app]=\(appID)&filter[version]=\(q(buildNumber))"
            + "&filter[preReleaseVersion.version]=\(q(marketingVersion))&limit=1"))
        if let build = found.first {
            buildID = build["id"] as? String
            state = attributes(build)["processingState"] as? String ?? "?"
            if state != "PROCESSING" { break }
        }
        print("Build \(marketingVersion) (\(buildNumber)): \(state)")
        try await Task.sleep(for: .seconds(30))
    }
    guard let buildID else { fail("build \(marketingVersion) (\(buildNumber)) never appeared in App Store Connect") }
    print("Build \(marketingVersion) (\(buildNumber)): \(state)")
    guard state == "VALID" else {
        if state == "PROCESSING" {
            print("::warning::Build \(buildNumber) is still processing after 40 minutes; internal testers get it when it's done.")
            return
        }
        fail("App Store Connect rejected build \(buildNumber): \(state) (see the email from App Store Connect)")
    }

    // 2. Internal testers.
    var groups = items(try await call("GET", "/v1/apps/\(appID)/betaGroups?limit=50"))
        .filter { attributes($0)["isInternalGroup"] as? Bool == true }
    if groups.isEmpty {
        let created = try await call("POST", "/v1/betaGroups", body: ["data": [
            "type": "betaGroups",
            "attributes": ["name": "Team", "isInternalGroup": true, "hasAccessToAllBuilds": true],
            "relationships": ["app": ["data": ["type": "apps", "id": appID]]],
        ]])
        guard let group = created["data"] as? JSON, let groupID = group["id"] as? String else { fail("couldn't create an internal group") }
        groups = [group]
        print("Created the internal TestFlight group \"Team\" (all builds).")
        var added = 0
        for user in items(try await call("GET", "/v1/users?limit=50")) {
            let a = attributes(user)
            guard let email = a["username"] as? String else { continue }
            do {
                _ = try await call("POST", "/v1/betaTesters", body: ["data": [
                    "type": "betaTesters",
                    "attributes": ["email": email, "firstName": a["firstName"] as? String ?? "", "lastName": a["lastName"] as? String ?? ""],
                    "relationships": ["betaGroups": ["data": [["type": "betaGroups", "id": groupID]]]],
                ]])
                added += 1
            } catch {
                print("::warning::Couldn't add a team member to the internal group: \(error.localizedDescription)")
            }
        }
        print("Added \(added) team member(s) as internal testers; each gets a TestFlight invitation by email.")
    }
    for group in groups {
        let name = attributes(group)["name"] as? String ?? "?"
        if attributes(group)["hasAccessToAllBuilds"] as? Bool == true {
            print("Internal group \"\(name)\": gets every build automatically.")
            continue
        }
        _ = try await call("POST", "/v1/betaGroups/\(group["id"] as! String)/relationships/builds",
                           body: ["data": [["type": "builds", "id": buildID]]])
        print("Internal group \"\(name)\": build \(buildNumber) added.")
    }

    // 3. The latest builds, as App Store Connect lists them.
    print("\nLatest builds of \(bundleID):")
    let latest = try await call("GET", "/v1/builds?filter[app]=\(appID)&sort=-uploadedDate&limit=5&include=preReleaseVersion")
    let versions = Dictionary(uniqueKeysWithValues: (latest["included"] as? [JSON] ?? []).compactMap { v -> (String, String)? in
        guard let id = v["id"] as? String, let version = attributes(v)["version"] as? String else { return nil }
        return (id, version)
    })
    for build in items(latest) {
        let a = attributes(build)
        let versionID = ((build["relationships"] as? JSON)?["preReleaseVersion"] as? JSON)?["data"] as? JSON
        let version = versions[versionID?["id"] as? String ?? ""] ?? "?"
        print("  \(version) (\(a["version"] ?? "?"))  \(a["processingState"] ?? "?")  uploaded \(a["uploadedDate"] ?? "?")")
    }
}

do { try await run() } catch { fail(error.localizedDescription) }
