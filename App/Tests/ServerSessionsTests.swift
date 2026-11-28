import XCTest
import Synchronization
import AckshuallyCore
@testable import Ackshually

/// A scripted `/v1/auth/*`: App Attest succeeds unless `appleStatus` says otherwise; the dev exchange accepts any
/// token. Records the paths.
final class AuthRouteStub: URLProtocol {
    struct State { var appleStatus = 200; var seen: [String] = []; var issued = 0 }
    static let state = Mutex(State())

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        let path = request.url?.path ?? ""
        let (status, body): (Int, String) = Self.state.withLock { s in
            s.seen.append(path)
            s.issued += 1
            let session = #"{"token":"acks_\#(s.issued)","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"SUBJECT"}"#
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

/// App Attest through `ServerSessions` and the credentials: attestation first, the rollout fallback to the bundled
/// token when attestation is refused (and Settings says why), no fallback for a rate limit, one session source per
/// route.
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

    private func credentials(bundledToken: String? = "fake-bundled") -> InMemoryCredentials {
        InMemoryCredentials(bundledToken: bundledToken, serverURL: server, attest: ScriptedAttestDevice(), urlSession: urlSession)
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

    func testARejectedAttestationFallsBackToTheBundledToken() async throws {
        AuthRouteStub.state.withLock { $0.appleStatus = 401 }
        let c = credentials()
        let token = try await c.auth(for: try XCTUnwrap(c.route)).token()
        XCTAssertEqual(token, "acks_3")
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }.last, "/v1/auth/dev")
        XCTAssertEqual(c.status.attest, .fellBack(reason: "App Attest rejected: nonce does not match the challenge"))
        XCTAssertTrue(c.status.detail.hasPrefix("Built-in token (App Attest failed:"), c.status.detail)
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
    }

    func testWithoutAFallbackARejectedAttestationIsAnError() async throws {
        AuthRouteStub.state.withLock { $0.appleStatus = 401 }
        let c = credentials(bundledToken: nil)
        do {
            _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
            XCTFail("expected the rejection")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(AnswerFailure(e, route: .server).opensSettings, true)
        }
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
        let c = InMemoryCredentials(bundledToken: "fake-bundled", serverURL: server, urlSession: urlSession)
        XCTAssertEqual(c.route, .server(proof: .token("fake-bundled"), url: server))
        _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
        XCTAssertEqual(AuthRouteStub.state.withLock { $0.seen }, ["/v1/auth/dev"])
    }
}
