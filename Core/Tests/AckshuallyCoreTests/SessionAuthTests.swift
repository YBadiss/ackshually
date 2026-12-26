import XCTest
@testable import AckshuallyCore

/// A value behind a lock (Core targets macOS 14, before `Mutex`).
final class Locked<Value>: @unchecked Sendable {
    private var value: Value
    private let lock = NSLock()
    init(_ value: Value) { self.value = value }
    func withLock<T>(_ body: (inout Value) throws -> T) rethrows -> T {
        lock.lock()
        defer { lock.unlock() }
        return try body(&value)
    }
}

/// A fake server for `/v1/auth/*` and one API route (`HEAD /v1/rulebooks/…`): issues `acks_<n>` sessions and
/// answers the API route 401 for any token in `expired`.
final class AuthStubAPI: URLProtocol {
    struct State {
        var issued = 0
        var expired = Set<String>()
        var seen: [(path: String, body: [String: String], auth: String?)] = []
    }
    static let state = Locked(State())

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        let path = request.url?.path ?? ""
        var data = request.httpBody ?? Data()
        if data.isEmpty, let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 4096)
            while s.hasBytesAvailable { let n = s.read(&buf, maxLength: buf.count); if n <= 0 { break }; data.append(buf, count: n) }
            s.close()
        }
        let body = (try? JSONSerialization.jsonObject(with: data) as? [String: String]) ?? [:]
        let auth = request.value(forHTTPHeaderField: "authorization")
        let (status, text): (Int, String) = Self.state.withLock { s in
            s.seen.append((path, body, auth))
            func session(_ subject: String) -> (Int, String) {
                s.issued += 1
                return (200, #"{"token":"acks_\#(s.issued)","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"\#(subject)"\#(subject.hasPrefix("dev:") ? #","developer":true"# : "")}"#)
            }
            func error(_ status: Int, _ type: String, _ message: String) -> (Int, String) {
                (status, #"{"type":"error","error":{"type":"\#(type)","message":"\#(message)"}}"#)
            }
            switch path {
            case "/v1/auth/dev":
                return body["token"] == "ack_dev" ? session("dev:laptop") : error(401, "authentication_error", "Missing or unknown app token")
            default:
                let token = auth?.replacingOccurrences(of: "Bearer ", with: "") ?? ""
                if token.isEmpty || s.expired.contains(token) { return error(401, "authentication_error", "App token expired") }
                return (200, "")
            }
        }
        let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["content-type": "application/json"])!
        client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(text.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}

final class SessionAuthTests: XCTestCase {
    private let url = URL(string: "https://server.test")!
    private var urlSession: URLSession {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AuthStubAPI.self]
        return URLSession(configuration: c)
    }
    private var client: AuthClient { AuthClient(baseURL: url, platform: .ios, session: urlSession) }

    override func setUp() {
        AuthStubAPI.state.withLock { $0 = .init() }
    }

    func testDevExchange() async throws {
        let s = try await client.dev(token: "ack_dev")
        XCTAssertEqual(s.subject, "dev:laptop")
        XCTAssertTrue(s.developer, "the server's developer flag comes with the session")
        XCTAssertFalse(s.admin, "no admin flag: not an admin")
        do {
            _ = try await client.dev(token: "ack_wrong")
            XCTFail("expected 401")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(e.status, 401)
        }
    }

    func testAuthenticatorCachesRefreshesBeforeExpiryAndAfterInvalidate() async throws {
        let clock = Locked(Date(timeIntervalSince1970: 0))
        let counter = Locked(0)
        let auth = SessionAuthenticator(now: { clock.withLock { $0 } }) {
            let n = counter.withLock { $0 += 1; return $0 }
            return Session(token: "acks_\(n)", expiresAt: Date(timeIntervalSince1970: 3600), subject: "device:x")
        }
        let a = try await auth.token()
        let b = try await auth.token()
        XCTAssertEqual(a, "acks_1")
        XCTAssertEqual(b, "acks_1", "cached")
        await auth.invalidate("acks_other")
        let c = try await auth.token()
        XCTAssertEqual(c, "acks_1", "invalidating another token keeps this one")
        await auth.invalidate("acks_1")
        let d = try await auth.token()
        XCTAssertEqual(d, "acks_2")
        clock.withLock { $0 = Date(timeIntervalSince1970: 3600 - 30) }
        let e = try await auth.token()
        XCTAssertEqual(e, "acks_3", "exchanged again within a minute of expiry")
    }

    func testConcurrentCallersShareOneExchange() async throws {
        let counter = Locked(0)
        let auth = SessionAuthenticator {
            try await Task.sleep(for: .milliseconds(50))
            let n = counter.withLock { $0 += 1; return $0 }
            return Session(token: "acks_\(n)", expiresAt: .distantFuture, subject: "dev:x")
        }
        let tokens = try await withThrowingTaskGroup(of: String.self) { group in
            for _ in 0..<5 { group.addTask { try await auth.token() } }
            return try await group.reduce(into: []) { $0.append($1) }
        }
        XCTAssertEqual(Set(tokens), ["acks_1"])
        let exchanges = await auth.exchanges
        XCTAssertEqual(exchanges, 1)
    }

    func testEngineProviderRefreshesTheSessionOnA401AndRetriesOnce() async throws {
        AuthStubAPI.state.withLock { _ = $0.expired.insert("acks_1") }
        let client = self.client
        let auth = SessionAuthenticator { try await client.dev(token: "ack_dev") }
        let provider = ServerEngineProvider(config: .init(baseURL: url, auth: auth), session: urlSession)
        try await provider.upload(ServerEngineProvider.books(for: AnswerRequest(pdf: Data([1]), documentTitle: "T", question: "Q")))
        let sent = AuthStubAPI.state.withLock { $0.seen.filter { $0.path.hasPrefix("/v1/rulebooks") } }
        XCTAssertEqual(sent.map(\.auth), ["Bearer acks_1", "Bearer acks_2"])
    }

    func testSorterRefreshesTheSessionOnA401() async throws {
        AuthStubAPI.state.withLock { _ = $0.expired.insert("acks_1") }
        let client = self.client
        let auth = SessionAuthenticator { try await client.dev(token: "ack_dev") }
        let sorter = RulebookSorter(auth: auth, baseURL: url, session: urlSession)
        _ = try? await sorter.sort([RulebookSorter.File(fileName: "a.pdf", pdfTitle: "A", pageCount: 1, text: "")], games: [])
        let sent = AuthStubAPI.state.withLock { $0.seen.filter { $0.path == "/v1/messages" } }
        XCTAssertEqual(sent.map(\.auth), ["Bearer acks_1", "Bearer acks_2"])
    }
}
