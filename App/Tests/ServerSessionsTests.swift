import XCTest
import Synchronization
import AckshuallyCore
@testable import Ackshually

/// A scripted server for signing in: code 123456 works; `signedOut` ends every sign-in; `offline` fails every request.
final class AuthRouteStub: URLProtocol {
    struct State {
        var seen: [String] = []
        var bodies: [String] = []
        var issued = 0
        var signedOut = false
        var offline = false
        var admin: Bool?
        var developer: Bool?
    }
    static let state = Mutex(State())

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        let path = request.url?.path ?? ""
        var data = Data()
        if let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 4096)
            while case let n = s.read(&buf, maxLength: buf.count), n > 0 { data.append(buf, count: n) }
            s.close()
        }
        let text = String(decoding: data, as: UTF8.self)
        let (offline, status, body): (Bool, Int, String) = Self.state.withLock { s in
            s.seen.append(path)
            s.bodies.append(text)
            if s.offline { return (true, 0, "") }
            s.issued += 1
            let flags = (s.developer.map { #","developer":\#($0)"# } ?? "") + (s.admin.map { #","admin":\#($0)"# } ?? "")
            func session(_ subject: String, _ more: String = "") -> String {
                #"{"token":"acks_\#(s.issued)","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"\#(subject)"\#(flags)\#(more)}"#
            }
            func error(_ code: String) -> String { #"{"type":"error","error":{"type":"authentication_error","message":"m","code":"\#(code)"}}"# }
            switch path {
            case "/v1/auth/email": return (false, 200, #"{"request":"r\#(s.issued)"}"#)
            case "/v1/auth/email/verify":
                guard text.contains("123456") else { return (false, 401, error("wrong_code")) }
                return (false, 200, session("user:u1", #","refreshToken":"ackr_1","account":{"id":"u1","email":"sam@example.com","name":null}"#))
            case "/v1/auth/refresh": return s.signedOut ? (false, 401, error("signed_out")) : (false, 200, session("user:u1"))
            case "/v1/auth/signout", "/v1/account": return (false, 200, "{}")
            case "/v1/auth/dev": return (false, 200, session("dev:bundled"))
            default: return (false, 404, "")
            }
        }
        if offline { client?.urlProtocol(self, didFailWithError: URLError(.notConnectedToInternet)); return }
        let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["content-type": "application/json"])!
        client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(body.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}

    static var session: URLSession {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AuthRouteStub.self]
        return URLSession(configuration: c)
    }
    static let url = URL(string: "https://server.test")!
    static let signedIn = SignedIn(account: Account(id: "u1", email: "sam@example.com"), refreshToken: "ackr_1")

    static func credentials(_ signedIn: SignedIn? = nil, devToken: String? = nil, settings: InMemorySettings? = nil) -> InMemoryCredentials {
        InMemoryCredentials(devToken: devToken, serverURL: url, signedIn: signedIn, urlSession: session, settings: settings)
    }
}

/// Sessions for the account or a developer token: one per route, reused, and the server's flags kept.
final class ServerSessionsTests: XCTestCase {
    override func setUp() { AuthRouteStub.state.withLock { $0 = .init() } }

    private var seen: [String] { AuthRouteStub.state.withLock { $0.seen } }

    func testTheAccountGetsASessionReusedAcrossQuestions() async throws {
        let c = AuthRouteStub.credentials(AuthRouteStub.signedIn, devToken: "fake-dev")
        XCTAssertEqual(c.status.active, .account)
        XCTAssertEqual(c.status.detail, "Your account · server.test")
        let route = try XCTUnwrap(c.route)
        let a = try await c.auth(for: route).token()
        let b = try await c.auth(for: route).token()
        XCTAssertEqual(a, b)
        XCTAssertEqual(seen, ["/v1/auth/refresh"])
    }

    func testASignInTheServerEndedIsForgotten() async throws {
        AuthRouteStub.state.withLock { $0.signedOut = true }
        let c = AuthRouteStub.credentials(AuthRouteStub.signedIn)
        do {
            _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
            XCTFail("expected signed_out")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(e.code, "signed_out")
        }
        XCTAssertNil(c.sessions.accounts.account)
        XCTAssertNil(c.route)
    }

    func testBeingOfflineKeepsTheSignIn() async throws {
        AuthRouteStub.state.withLock { $0.offline = true }
        let c = AuthRouteStub.credentials(AuthRouteStub.signedIn)
        await c.refreshSession()
        XCTAssertEqual(c.sessions.accounts.account?.id, "u1")
    }

    func testTheSimulatorExchangesTheToken() async throws {
        let c = AuthRouteStub.credentials(devToken: "fake-dev")
        XCTAssertEqual(c.route, .server(proof: .token("fake-dev"), url: AuthRouteStub.url))
        _ = try await c.auth(for: try XCTUnwrap(c.route)).token()
        XCTAssertEqual(seen, ["/v1/auth/dev"])
    }

    /// The server's developer and admin flags are kept in the settings with each exchange (Settings' sections, decision
    /// 2026-11-29-settings-for-developers); an exchange that fails leaves the last ones.
    func testEachExchangeKeepsTheFlags() async throws {
        let settings = InMemorySettings()
        AuthRouteStub.state.withLock { $0.developer = true; $0.admin = true }
        await AuthRouteStub.credentials(AuthRouteStub.signedIn, settings: settings).refreshSession()
        XCTAssertTrue(settings.lastSessionDeveloper)
        XCTAssertTrue(settings.lastSessionAdmin)

        AuthRouteStub.state.withLock { $0.offline = true }
        await AuthRouteStub.credentials(AuthRouteStub.signedIn, settings: settings).refreshSession()
        XCTAssertTrue(settings.lastSessionDeveloper, "a failed exchange keeps the last flag")

        AuthRouteStub.state.withLock { $0 = .init() }
        await AuthRouteStub.credentials(devToken: "fake-dev", settings: settings).refreshSession()
        XCTAssertFalse(settings.lastSessionDeveloper, "no flag from the server: not a developer")
        XCTAssertFalse(settings.lastSessionAdmin, "no flag from the server: not an admin")
    }
}
