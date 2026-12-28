import XCTest
@testable import AckshuallyCore

/// Scripted account routes: the next reply per path, and what was sent.
final class AccountStubAPI: URLProtocol {
    struct Sent { var method: String; var path: String; var body: [String: Any]; var auth: String? }
    static let state = Locked((replies: [String: (Int, String)](), sent: [Sent]()))

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        var data = Data()
        if let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 4096)
            while case let n = s.read(&buf, maxLength: buf.count), n > 0 { data.append(buf, count: n) }
            s.close()
        }
        let path = request.url!.path
        let sent = Sent(method: request.httpMethod ?? "", path: path,
                        body: (try? JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:],
                        auth: request.value(forHTTPHeaderField: "authorization"))
        let (status, text) = Self.state.withLock { $0.sent.append(sent); return $0.replies[path] ?? (404, "") }
        client?.urlProtocol(self, didReceive: HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!,
                            cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(text.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

final class AccountTests: XCTestCase {
    private let client: AuthClient = {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AccountStubAPI.self]
        return AuthClient(baseURL: URL(string: "https://server.test")!, platform: .ios, session: URLSession(configuration: c))
    }()
    private let session = #"{"token":"acks_1","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"user:u1","admin":true"#

    override func setUp() { AccountStubAPI.state.withLock { $0 = ([:], []) } }

    private func reply(_ path: String, _ status: Int, _ body: String) { AccountStubAPI.state.withLock { $0.replies[path] = (status, body) } }
    private var sent: [AccountStubAPI.Sent] { AccountStubAPI.state.withLock { $0.sent } }

    func testACodeThenASignIn() async throws {
        reply("/v1/auth/email", 200, #"{"request":"r1"}"#)
        reply("/v1/auth/email/verify", 200, session + #","refreshToken":"ackr_1","account":{"id":"u1","email":"a@example.com","name":null,"created":"2026-12-26"}}"#)
        let request = try await client.requestCode(email: "a@example.com", language: "fr")
        XCTAssertEqual(request, "r1")
        let signedIn = try await client.signIn(request: request, code: "012345")
        XCTAssertEqual(signedIn, SignedIn(account: Account(id: "u1", email: "a@example.com"), refreshToken: "ackr_1"))
        XCTAssertEqual(sent[0].body as? [String: String], ["email": "a@example.com", "language": "fr"])
        XCTAssertEqual(sent[1].body as? [String: String], ["request": "r1", "code": "012345", "platform": "ios"])
    }

    func testRefreshSignOutAndDelete() async throws {
        reply("/v1/auth/refresh", 200, session + "}")
        reply("/v1/auth/signout", 200, "{}")
        reply("/v1/account", 200, "{}")
        let s = try await client.refresh("ackr_1")
        XCTAssertEqual(s.subject, "user:u1")
        XCTAssertTrue(s.admin)
        try await client.deleteAccount(session: s)
        try await client.signOut("ackr_1", everywhere: true)
        XCTAssertEqual(sent.map(\.method), ["POST", "DELETE", "POST"])
        XCTAssertEqual(sent[1].auth, "Bearer acks_1")
        XCTAssertEqual(sent[2].body["everywhere"] as? Bool, true)
    }

    func testErrorsKeepTheServersCode() async {
        reply("/v1/auth/email", 429, #"{"type":"error","error":{"type":"rate_limit_error","message":"Too many","code":"too_many_codes","params":{"minutes":12}}}"#)
        do {
            _ = try await client.requestCode(email: "a@example.com", language: nil)
            XCTFail("expected an error")
        } catch {
            let e = error as? ClaudeAPIError
            XCTAssertEqual(e?.code, "too_many_codes")
            XCTAssertEqual(e?.param("minutes"), 12)
            XCTAssertNil(e?.param("hours"))
        }
    }

    func testThePassFromTheWebsite() async throws {
        reply("/v1/auth/app", 200, session + #","refreshToken":"ackr_2","account":{"id":"u1","email":"a@example.com","install":null}}"#)
        let signedIn = try await client.signIn(pass: "p1")
        XCTAssertEqual(signedIn, SignedIn(account: Account(id: "u1", email: "a@example.com"), refreshToken: "ackr_2"))
        XCTAssertEqual(sent[0].body as? [String: String], ["pass": "p1", "platform": "ios"])
    }

    func testInvitationLinks() async throws {
        let list = #""links":[{"id":"i1","url":"https://server.test/join/t1","created":"2026-12-28T12:00:00.123Z","expires":"2027-01-27T12:00:00.123Z","joined":false,"email":null}],"left":null}"#
        reply("/v1/invite-links", 200, #"{"made":"i1",\#(list)"#)
        reply("/v1/invite-links/i1", 200, #"{"links":[],"left":5}"#)
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AccountStubAPI.self]
        let server = InviteServer(RulebookServer(baseURL: URL(string: "https://server.test")!, token: "acks_1", session: URLSession(configuration: c)))
        let made = Date(timeIntervalSince1970: 1_798_459_200)
        let link = InviteLinks.Link(id: "i1", url: URL(string: "https://server.test/join/t1")!, created: made, expires: made.addingTimeInterval(30 * 86_400))
        let after = try await server.make()
        XCTAssertEqual(after, InviteLinks(links: [link], left: nil, made: "i1"))
        let cancelled = try await server.cancel("i1")
        XCTAssertEqual(cancelled, InviteLinks(links: [], left: 5))
        _ = try await server.list()
        XCTAssertEqual(sent.map(\.method), ["POST", "DELETE", "GET"])
        XCTAssertEqual(sent[0].auth, "Bearer acks_1")
    }
}
