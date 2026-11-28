// Lists the team's signing certificates (type, name, expiry, ID), newest first. Read-only. Run by the TestFlight
// workflow when dispatched with list_certificates. A certificate expires a year after it was created, so the
// expiry date tells when each was made (e.g. the ones a CI runner created).
//
//   swift .github/scripts/asc-certificates.swift
//   env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (the .p8)
import CryptoKit
import Foundation

let env = ProcessInfo.processInfo.environment
guard let keyID = env["ASC_KEY_ID"], let issuer = env["ASC_ISSUER_ID"], let keyPath = env["ASC_KEY_PATH"] else {
    FileHandle.standardError.write(Data("error: ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_PATH must be set\n".utf8))
    exit(1)
}

func base64url(_ data: Data) -> String {
    data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
        .replacingOccurrences(of: "=", with: "")
}

func token() throws -> String {
    let key = try P256.Signing.PrivateKey(pemRepresentation: String(contentsOfFile: keyPath, encoding: .utf8))
    let now = Int(Date().timeIntervalSince1970)
    let header = try JSONSerialization.data(withJSONObject: ["alg": "ES256", "kid": keyID, "typ": "JWT"])
    let claims = try JSONSerialization.data(withJSONObject: ["iss": issuer, "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"] as [String: Any])
    let input = base64url(header) + "." + base64url(claims)
    return input + "." + base64url(try key.signature(for: Data(input.utf8)).rawRepresentation)
}

var request = URLRequest(url: URL(string: "https://api.appstoreconnect.apple.com/v1/certificates?limit=200")!)
request.setValue("Bearer \(try token())", forHTTPHeaderField: "Authorization")
let (data, response) = try await URLSession.shared.data(for: request)
guard (response as! HTTPURLResponse).statusCode == 200,
      let items = (try JSONSerialization.jsonObject(with: data) as? [String: Any])?["data"] as? [[String: Any]] else {
    FileHandle.standardError.write(Data("error: GET /v1/certificates → \((response as! HTTPURLResponse).statusCode)\n".utf8))
    exit(1)
}
let rows = items.map { item -> (String, String, String, String) in
    let a = item["attributes"] as? [String: Any] ?? [:]
    return (a["certificateType"] as? String ?? "?", a["displayName"] as? String ?? a["name"] as? String ?? "?",
            a["expirationDate"] as? String ?? "?", item["id"] as? String ?? "?")
}.sorted { $0.2 > $1.2 }
print("\(rows.count) certificates (newest first; created = expiry − 1 year):")
for (type, name, expiry, id) in rows {
    print("  \(type.padding(toLength: 22, withPad: " ", startingAt: 0))  expires \(expiry.prefix(10))  \(name)  [\(id)]")
}
