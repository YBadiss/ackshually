import XCTest
@testable import AckshuallyCore

/// Answers `/v1/admin/*` with `reply` (status, body) and records each request and its JSON body.
final class AdminStubAPI: URLProtocol {
    struct State {
        var reply: (Int, String) = (200, "")
        var seen: [(method: String, path: String, auth: String?, body: [String: Any])] = []
    }
    static let state = Locked(State())

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        var data = request.httpBody ?? Data()
        if data.isEmpty, let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 4096)
            while s.hasBytesAvailable { let n = s.read(&buf, maxLength: buf.count); if n <= 0 { break }; data.append(buf, count: n) }
            s.close()
        }
        let body = (try? JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:]
        let (status, text) = Self.state.withLock { s in
            s.seen.append((request.httpMethod ?? "", request.url?.path ?? "", request.value(forHTTPHeaderField: "authorization"), body))
            return s.reply
        }
        let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["content-type": "application/json"])!
        client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data(text.utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

/// `AdminClient` against the server's admin routes (`Server/src/admin.ts`): the reply's shape, the PUT body, a 403.
final class AdminClientTests: XCTestCase {
    /// What `GET /v1/admin/usage` answers (copied from the server's shape).
    static let usageJSON = #"""
    {"day":"2026-12-05","total":{"usd":20,"override":false,"envUSD":20,"todayUSD":5.01},
     "defaultCap":{"usd":5,"override":false,"envUSD":5},"devCapUSD":1,"maxCapUSD":100,
     "subjects":[{"subject":"device:28321e727978","label":"Yacine's iPhone","platform":"ios",
       "firstSeen":"2026-11-29T00:01:18.860Z","lastSeen":"2026-12-05T12:39:52.917Z","revoked":false,
       "today":{"usd":5.01,"requests":63},"week":{"usd":10.93,"requests":88},"capUSD":5,"capOverride":false},
      {"subject":"server:index","label":null,"platform":null,"firstSeen":null,"lastSeen":null,"revoked":false,
       "today":{"usd":0,"requests":0},"week":{"usd":0.13,"requests":12},"capUSD":null,"capOverride":false}]}
    """#

    private var client: AdminClient {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [AdminStubAPI.self]
        return AdminClient(baseURL: URL(string: "https://server.test")!, auth: StaticToken("acks_1"), session: URLSession(configuration: c))
    }

    override func setUp() {
        AdminStubAPI.state.withLock { $0 = .init(reply: (200, Self.usageJSON)) }
    }

    func testUsageDecodesTheServersReply() async throws {
        let u = try await client.usage()
        XCTAssertEqual(u.total.todayUSD, 5.01)
        XCTAssertEqual(u.defaultCap, AdminUsage.Cap(usd: 5, envUSD: 5))
        XCTAssertEqual(u.subjects.map(\.subject), ["device:28321e727978", "server:index"])
        XCTAssertEqual(u.subjects[0].label, "Yacine's iPhone")
        XCTAssertEqual(u.subjects[0].week, .init(usd: 10.93, requests: 88))
        XCTAssertNil(u.subjects[1].capUSD)
        let sent = try XCTUnwrap(AdminStubAPI.state.withLock { $0.seen.first })
        XCTAssertEqual(sent.method, "GET")
        XCTAssertEqual(sent.path, "/v1/admin/usage")
        XCTAssertEqual(sent.auth, "Bearer acks_1")
    }

    func testUpdateSendsSetsAndResets() async throws {
        _ = try await client.update(CapsChange(totalCapUSD: .set(30), subjects: [
            .init(subject: "device:a", dailyCapUSD: .reset, label: .set("Friend")),
        ]))
        let sent = try XCTUnwrap(AdminStubAPI.state.withLock { $0.seen.first })
        XCTAssertEqual(sent.method, "PUT")
        XCTAssertEqual(sent.path, "/v1/admin/caps")
        XCTAssertEqual(sent.body["totalCapUSD"] as? Double, 30)
        XCTAssertNil(sent.body["defaultCapUSD"], "left out: unchanged")
        let subject = try XCTUnwrap((sent.body["subjects"] as? [[String: Any]])?.first)
        XCTAssertEqual(subject["subject"] as? String, "device:a")
        XCTAssertTrue(subject["dailyCapUSD"] is NSNull, "reset is null")
        XCTAssertEqual(subject["label"] as? String, "Friend")
    }

    func testNotAnAdminIsA403() async {
        AdminStubAPI.state.withLock { $0.reply = (403, #"{"type":"error","error":{"type":"permission_error","message":"Not an admin"}}"#) }
        do {
            _ = try await client.usage()
            XCTFail("expected 403")
        } catch let e as ClaudeAPIError {
            XCTAssertEqual(e.status, 403)
            XCTAssertEqual(e.message, "Not an admin")
        } catch {
            XCTFail("\(error)")
        }
    }
}
