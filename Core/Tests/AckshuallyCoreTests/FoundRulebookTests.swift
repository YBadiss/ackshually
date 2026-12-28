import XCTest
@testable import AckshuallyCore

/// Finding a game's rulebooks through the server: the results as they come, and why a search ends early.
final class FoundRulebookTests: XCTestCase {
    private var server: RulebookServer {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [ErrorStubAPI.self]
        return RulebookServer(baseURL: URL(string: "https://server.test")!, token: "ack_test", session: URLSession(configuration: c))
    }

    private func find(_ status: Int, _ body: String) async throws -> [FoundRulebook] {
        ErrorStubAPI.next = .init(status: status, headers: [:], body: body)
        ErrorStubAPI.seen = []
        var out: [FoundRulebook] = []
        for try await f in server.find("Azul", language: "fr") { out.append(f) }
        return out
    }

    private static let line = #"{"type":"found","id":"a1","title":"Azul","site":"example.com","pages":6,"language":null,"rank":2}"#

    func testResultsAsTheyCome() async throws {
        let found = try await find(200, #"\#(Self.line)\#n{"type":"later"}\#n{"type":"done"}\#n"#)
        XCTAssertEqual(found, [FoundRulebook(id: "a1", title: "Azul", site: "example.com", pages: 6, rank: 2)])
        let sent = try XCTUnwrap(ErrorStubAPI.seen.first)
        XCTAssertEqual(sent.url?.path, "/v1/rulebooks/find")
        XCTAssertEqual(sent.value(forHTTPHeaderField: "authorization"), "Bearer ack_test")
    }

    func testASearchCutOffIsAnError() async throws {
        do { _ = try await find(200, Self.line); XCTFail("no done") } catch { XCTAssertTrue(error is URLError) }
    }

    func testWhyASearchFailed() async throws {
        let limit = #"{"type":"error","error":{"type":"rate_limit_error","message":"m","code":"daily_limit"}}"#
        do { _ = try await find(429, limit); XCTFail("failed") } catch let e as ClaudeAPIError { XCTAssertEqual(e.code, "daily_limit") }
        let half = #"{"type":"error","code":"search_failed"}"#
        do { _ = try await find(200, half); XCTFail("failed") } catch { XCTAssertTrue(error is ClaudeAPIError) }
    }

    func testThePDFMustBeTheOneFound() async throws {
        ErrorStubAPI.next = .init(status: 200, headers: [:], body: "%PDF-1.7")
        let id = RulebookServer.id(of: Data("%PDF-1.7".utf8))
        let pdf = try await server.foundPDF(id: id)
        XCTAssertEqual(pdf, Data("%PDF-1.7".utf8))
        do { _ = try await server.foundPDF(id: "other"); XCTFail("another file") } catch { XCTAssertTrue(error is URLError) }
    }
}
