import XCTest
import Synchronization
import AckshuallyCore
@testable import Ackshually

/// A scripted `/v1/auth/*`: App Attest succeeds unless `appleStatus` says otherwise; the dev exchange accepts any
/// token. Records the paths.
final class AuthRouteStub: URLProtocol {
    struct State { var appleStatus = 200; var seen: [String] = []; var issued = 0; var developer: Bool?; var admin: Bool? }
    static let state = Mutex(State())

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        let path = request.url?.path ?? ""
        let (status, body): (Int, String) = Self.state.withLock { s in
            s.seen.append(path)
            s.issued += 1
            let flag = (s.developer.map { #","developer":\#($0)"# } ?? "") + (s.admin.map { #","admin":\#($0)"# } ?? "")
            let session = #"{"token":"acks_\#(s.issued)","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"SUBJECT"\#(flag)}"#
            switch path {
            case "/v1/auth/challenge": return (200, #"{"challenge":"c"}"#)
            case "/v1/auth/apple" where s.appleStatus != 200:
                let type = s.appleStatus == 429 ? "rate_limit_error" : "authentication_error"
                return (s.appleStatus, #"{"type":"error","error":{"type":"\#(type)","message":"App Attest rejected: nonce does not match the challenge"}}"#)
            case "/v1/auth/apple": return (200, session.replacingOccurrences(of: "SUBJECT", with: "device:abc"))
            case "/v1/auth/dev": return (200, session.replacingOccurrences(of: "SUBJECT", with: "dev:bundled"))
            default: return (404, "")
            }
        }
        let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["content-type": "application/json"])!
        client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(body.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

/// A device that supports App Attest and signs anything.
struct ScriptedAttestDevice: AppAttestDevice {
    var isSupported: Bool { true }
    func generateKey() async throws -> String { "key" }
    func attestKey(_ keyID: String, clientDataHash: Data) async throws -> Data { Data("attestation".utf8) }
    func generateAssertion(_ keyID: String, clientDataHash: Data) async throws -> Data { Data("assertion".utf8) }
}

/// App Attest through `ServerSessions` and the credentials: attestation, a refused attestation is an error that
/// Settings explains (no token to fall back to), a rate limit isn't an attestation failure, one session source
/// per route.
final class ServerSessionsTests: XCTestCase {
    private let server = URL(string: "https://server.test")!
    private var urlSession: URLSession {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AuthRouteStub.self]
        return URLSession(configuration: c)
    }

    override func setUp() {
        AuthRouteStub.state.withLock { $0 = .init() }
    }

    private func credentials(devToken: String? = nil) -> InMemoryCredentials {
        InMemoryCredentials(devToken: devToken, serverURL: server, attest: ScriptedAttestDevice(), urlSession: urlSession)
    }

    func testAttestsWhereSupportedAndSettingsSaysSo() async throws {
        let c = credentials()
        XCTAssertEqual(c.status.active, .appAttest)
        XCTAssertEqual(c.status.detail, "App Attest · this device · server.test")
        let route = try XCTUnwrap(c.route)
        _ = try await c.auth(for: route).token()
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }, ["/v1/auth/challenge", "/v1/auth/apple"])
        XCTAssertEqual(c.status.attest, .attested(subject: "device:abc"))
        XCTAssertEqual(c.status.detail, "App Attest · device:abc · server.test")
    }

    func testARejectedAttestationIsAnErrorSettingsExplains() async throws {
        AuthRouteStub.state.withLock { $0.appleStatus = 401 }
        let c = credentials(devToken: "fake-dev")
        do {
            _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
            XCTFail("expected the rejection")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(e.status, 401)
            XCTAssertTrue(AnswerFailure(e, route: .server).opensSettings)
        }
        XCTAssertFalse(AuthRouteStub.state.withLock { $0.seen }.contains("/v1/auth/dev"), "no token to fall back to")
        XCTAssertEqual(c.status.attest, .failed(reason: "App Attest rejected: nonce does not match the challenge"))
        XCTAssertTrue(c.status.detail.hasPrefix("App Attest failed:"), c.status.detail)
    }

    func testARateLimitIsNotAnAttestationFailure() async throws {
        AuthRouteStub.state.withLock { $0.appleStatus = 429 }
        let c = credentials()
        do {
            _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
            XCTFail("expected the rate limit")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(e.status, 429)
        }
        XCTAssertFalse(AuthRouteStub.state.withLock { $0.seen }.contains("/v1/auth/dev"))
        XCTAssertNil(c.status.attest, "a rate limit says nothing about attestation")
    }

    func testOneSessionPerRouteReusedAcrossQuestions() async throws {
        let c = credentials()
        let route = try XCTUnwrap(c.route)
        let a = try await c.auth(for: route).token()
        let b = try await c.auth(for: route).token()
        XCTAssertEqual(a, b)
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }.filter { $0 == "/v1/auth/apple" }.count, 1)
    }

    func testTheSimulatorExchangesTheToken() async throws {
        let c = InMemoryCredentials(devToken: "fake-dev", serverURL: server, urlSession: urlSession)
        XCTAssertEqual(c.route, .server(proof: .token("fake-dev"), url: server))
        _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }, ["/v1/auth/dev"])
    }

    /// The server's developer flag is kept in the settings with each exchange (Settings' sections, decision
    /// 2026-11-29-settings-for-developers); an exchange that fails leaves the last one.
    func testEachExchangeKeepsTheDeveloperFlag() async throws {
        let settings = InMemorySettings()
        let c = InMemoryCredentials(serverURL: server, attest: ScriptedAttestDevice(), urlSession: urlSession, settings: settings)
        AuthRouteStub.state.withLock { $0.developer = true; $0.admin = true }
        await c.refreshSession()
        XCTAssertTrue(settings.lastSessionDeveloper)
        XCTAssertTrue(settings.lastSessionAdmin, "the admin flag too (Settings › Admin)")
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }, ["/v1/auth/challenge", "/v1/auth/apple"], "a session at launch")

        let dev = InMemoryCredentials(devToken: "fake-dev", serverURL: server, urlSession: urlSession, settings: settings)
        AuthRouteStub.state.withLock { $0.developer = nil; $0.admin = nil }
        await dev.refreshSession()
        XCTAssertFalse(settings.lastSessionDeveloper, "no flag from the server: not a developer")
        XCTAssertFalse(settings.lastSessionAdmin, "no flag from the server: not an admin")

        settings.lastSessionDeveloper = true
        AuthRouteStub.state.withLock { $0.appleStatus = 401 }
        await InMemoryCredentials(serverURL: server, attest: ScriptedAttestDevice(), urlSession: urlSession, settings: settings).refreshSession()
        XCTAssertTrue(settings.lastSessionDeveloper, "a failed exchange keeps the last flag")
    }
}
