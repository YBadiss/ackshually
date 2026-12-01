import XCTest
@testable import AckshuallyCore

/// A fake ackshually server for Find Online: `/v1/rulebooks/search` streams `searchBody`, `/v1/rulebooks/fetch`
/// answers `fetchStatus` with `fetchBody`.
final class FindStubAPI: URLProtocol {
    nonisolated(unsafe) static var searchStatus = 200
    nonisolated(unsafe) static var searchBody = ""
    nonisolated(unsafe) static var fetchStatus = 200
    nonisolated(unsafe) static var fetchBody = Data()
    nonisolated(unsafe) static var bodies: [[String: Any]] = []
    nonisolated(unsafe) static var importBody = ""

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        var body = request.httpBody ?? Data()
        if body.isEmpty, let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 4096)
            while s.hasBytesAvailable { let n = s.read(&buf, maxLength: buf.count); if n <= 0 { break }; body.append(buf, count: n) }
            s.close()
        }
        Self.bodies.append((try? JSONSerialization.jsonObject(with: body) as? [String: Any]) ?? [:])
        let path = request.url?.path ?? ""
        let (status, data, headers): (Int, Data, [String: String]) = switch path {
        case "/v1/rulebooks/search": (Self.searchStatus, Data(Self.searchBody.utf8), ["content-type": Self.searchStatus == 200 ? "application/x-ndjson" : "application/json"])
        case "/v1/rulebooks/import": (200, Data(Self.importBody.utf8), ["content-type": "application/x-ndjson"])
        case "/v1/rulebooks/fetch":
            (Self.fetchStatus, Self.fetchBody, Self.fetchStatus == 200
                ? ["content-type": "application/pdf", "content-length": "\(Self.fetchBody.count)", "x-rulebook-id": String(repeating: "a", count: 64), "x-rulebook-pages": "32"]
                : ["content-type": "application/json"])
        default: (404, Data(), [:])
        }
        let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: headers)!
        client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: data)
        client?.urlProtocolDidFinishLoading(self)
    }

    override func stopLoading() {}
}

final class RulebookFinderTests: XCTestCase {
    private let law = #"{"game":"Root","title":"Law of Root","role":"core","url":"https://cdn.shopify.com/s/files/Root_Base_Law_Oct_2025.pdf","sourceDomain":"cdn.shopify.com","version":"Oct 2025","language":"en","isOfficial":true,"isCurrent":true,"downloadable":true,"note":null}"#
    private let old = #"{"game":"Root","title":"Law of Root","role":"core","url":"https://cdn.shopify.com/s/files/Root_Base_Law_Sep_2024.pdf","sourceDomain":"cdn.shopify.com","version":"Sep 2024","isOfficial":true,"isCurrent":false,"downloadable":true,"note":"Sep 2024; a newer Oct 2025 version exists"}"#
    private let bgg = #"{"game":"Root","title":"Root","role":"core","url":"https://boardgamegeek.com/boardgame/237182/root","sourceDomain":"boardgamegeek.com","isOfficial":false,"isCurrent":true,"downloadable":false,"note":"No official PDF found"}"#
    private let riverfolk = #"{"game":"Root","title":"Riverfolk Learn to Play","role":"add_on","url":"https://cdn.shopify.com/s/files/Root_Riverfolk.pdf","sourceDomain":"cdn.shopify.com","isOfficial":true,"isCurrent":true,"downloadable":true}"#

    private func server() -> RulebookServer {
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [FindStubAPI.self]
        return RulebookServer(baseURL: URL(string: "https://srv.test")!, token: "acks_t", session: URLSession(configuration: config))
    }

    override func setUp() {
        FindStubAPI.searchStatus = 200
        FindStubAPI.fetchStatus = 200
        FindStubAPI.bodies = []
    }

    func testParsesRowsProgressAndDoneSkippingBadLines() throws {
        var p = FindLineParser()
        XCTAssertEqual(try p.parse(#"{"type":"progress","stage":"search","detail":"root rulebook"}"#), .searching("root rulebook"))
        XCTAssertEqual(try p.parse(#"{"type":"progress","stage":"read","detail":"ledergames.com"}"#), .reading("ledergames.com"))
        guard case .found(let row)? = try p.parse(#"{"type":"row","row":\#(law)}"#) else { return XCTFail("no row") }
        XCTAssertEqual(row.title, "Law of Root")
        XCTAssertEqual(row.role, .core)
        XCTAssertEqual(row.game, "Root")
        XCTAssertTrue(row.isSuggested)
        // Bad JSON, a row missing its URL, and an unknown event are skipped, not fatal.
        XCTAssertNil(try p.parse(#"{"type":"row","row":{"title":"#))
        XCTAssertNil(try p.parse(#"{"type":"row","row":{"title":"No URL","role":"core"}}"#))
        XCTAssertNil(try p.parse("not json at all"))
        XCTAssertNil(try p.parse(#"{"type":"later"}"#))
        XCTAssertNil(try p.parse("   "))
        XCTAssertEqual(p.skipped, 3)
        XCTAssertFalse(p.finished)
        XCTAssertEqual(try p.parse(#"{"type":"done","rows":1}"#), .done(rows: 1))
        XCTAssertTrue(p.finished)
    }

    func testAnErrorLineEndsTheSearch() {
        var p = FindLineParser()
        XCTAssertThrowsError(try p.parse(#"{"type":"error","message":"The search stopped early. Try again."}"#)) {
            XCTAssertEqual($0 as? FindError, FindError("The search stopped early. Try again.", code: "search_stopped"))
        }
    }

    func testOldVersionsAndLinksAreNotSuggested() throws {
        let decode = { (s: String) in try JSONDecoder().decode(FoundRulebook.self, from: Data(s.utf8)) }
        let o = try decode(old)
        XCTAssertFalse(o.isCurrent)
        XCTAssertFalse(o.isSuggested)
        XCTAssertEqual(o.note, "Sep 2024; a newer Oct 2025 version exists")
        XCTAssertFalse(try decode(bgg).isSuggested)
        XCTAssertEqual(try decode(riverfolk).role, .addOn)
        // Round trip in the server's wire names.
        let again = try decode(String(decoding: try JSONEncoder().encode(o), as: UTF8.self))
        XCTAssertEqual(again, o)
    }

    func testSearchStreamsRowsAndSendsTheQuery() async throws {
        FindStubAPI.searchBody = [
            #"{"type":"progress","stage":"search","detail":"root rules"}"#,
            #"{"type":"row","row":\#(law)}"#,
            "{broken",
            #"{"type":"row","row":\#(riverfolk)}"#,
            #"{"type":"done","rows":2}"#,
        ].joined(separator: "\n")
        var events: [FindEvent] = []
        for try await e in server().search("Root with Riverfolk") { events.append(e) }
        XCTAssertEqual(events.count, 4)
        XCTAssertEqual(events.first, .searching("root rules"))
        XCTAssertEqual(events.last, .done(rows: 2))
        XCTAssertEqual(FindStubAPI.bodies.first?["query"] as? String, "Root with Riverfolk")
    }

    func testASearchCutShortIsAnError() async {
        FindStubAPI.searchBody = #"{"type":"row","row":\#(law)}"#
        do {
            for try await _ in server().search("Root") {}
            XCTFail("expected an error")
        } catch {
            XCTAssertEqual(error as? FindError, FindError("The search stopped early. Try again.", code: "search_stopped"))
        }
    }

    func testSearchPassesTheServersErrorThrough() async {
        FindStubAPI.searchStatus = 429
        FindStubAPI.searchBody = #"{"type":"error","error":{"type":"rate_limit_error","message":"Today's usage limit is reached, try again tomorrow"}}"#
        do {
            for try await _ in server().search("Root") {}
            XCTFail("expected an error")
        } catch {
            XCTAssertEqual((error as? ClaudeAPIError)?.status, 429)
        }
    }

    func testFetchReturnsTheBytesAndTheServersID() async throws {
        FindStubAPI.fetchBody = Data("%PDF-1.7 fake".utf8)
        let row = try JSONDecoder().decode(FoundRulebook.self, from: Data(law.utf8))
        let fetched = try await server().fetch(row, game: "Root")
        XCTAssertEqual(fetched.data, FindStubAPI.fetchBody)
        XCTAssertEqual(fetched.id, String(repeating: "a", count: 64))
        XCTAssertEqual(fetched.pages, 32)
        XCTAssertEqual(FindStubAPI.bodies.last?["url"] as? String, row.url.absoluteString)
        XCTAssertEqual(FindStubAPI.bodies.last?["game"] as? String, "Root")
    }

    func testFetchFailuresCarryTheRowsMessage() async throws {
        let row = try JSONDecoder().decode(FoundRulebook.self, from: Data(law.utf8))
        FindStubAPI.fetchStatus = 422
        FindStubAPI.fetchBody = Data(#"{"type":"error","error":{"type":"invalid_request_error","message":"Not a PDF","code":"not_pdf"}}"#.utf8)
        do { _ = try await server().fetch(row, game: "Root"); XCTFail() } catch {
            XCTAssertEqual(error as? FindError, FindError("Not a PDF", code: "not_pdf"))
        }
        FindStubAPI.fetchStatus = 502
        FindStubAPI.fetchBody = Data(#"{"type":"error","error":{"type":"site_blocked","message":"The site doesn't allow app downloads. Open it in Safari"}}"#.utf8)
        do { _ = try await server().fetch(row, game: "Root"); XCTFail() } catch {
            XCTAssertEqual((error as? FindError)?.openInBrowser, true)
        }
    }

    // MARK: Import

    func testImportLinesBecomeSteps() throws {
        var p = ImportLineParser()
        XCTAssertEqual(try p.parse(#"{"step":"download","bytes":100,"total":400}"#), .downloading(bytes: 100, total: 400))
        XCTAssertEqual(try p.parse(#"{"step":"downloaded","bytes":400}"#), .downloaded(bytes: 400))
        XCTAssertEqual(try p.parse(#"{"step":"shrink","from":96000000,"to":18000000}"#), .shrunk(from: 96_000_000, to: 18_000_000))
        XCTAssertEqual(try p.parse(#"{"step":"shrink","skipped":true}"#), .shrinkSkipped)
        XCTAssertEqual(try p.parse(#"{"step":"read","done":false}"#), .reading)
        XCTAssertEqual(try p.parse(#"{"step":"sorted","game":"Root","role":"add_on","title":"Riverfolk","firstPages":"Riverfolk Expansion"}"#),
                       .sorted(SortedBook(game: "Root", role: .addOn, title: "Riverfolk", firstPages: "Riverfolk Expansion")))
        XCTAssertNil(try p.parse("{broken"))
        XCTAssertNil(try p.parse(#"{"step":"later"}"#))
        XCTAssertFalse(p.isReady)
        XCTAssertEqual(try p.parse(#"{"step":"ready","id":"abc","pages":32,"bytes":6700000}"#), .ready(id: "abc", pages: 32, bytes: 6_700_000))
        XCTAssertTrue(p.isReady)
        XCTAssertThrowsError(try p.parse(#"{"step":"failed","at":"download","message":"Not a PDF","openInBrowser":false}"#)) {
            XCTAssertEqual($0 as? ImportFailure, ImportFailure(step: .download, message: "Not a PDF", code: "failed"), "an older server: no code")
        }
        // #102: the code and its params, for the app's own text.
        XCTAssertThrowsError(try p.parse(#"{"step":"failed","at":"download","code":"too_big","params":{"maxMB":60},"message":"Too big (over 60 MB)","openInBrowser":false}"#)) {
            XCTAssertEqual($0 as? ImportFailure, ImportFailure(step: .download, message: "Too big (over 60 MB)", code: "too_big", params: ["maxMB": "60"]))
        }
    }

    func testImportStreamsAndSendsTheRow() async throws {
        FindStubAPI.importBody = [#"{"step":"downloaded","bytes":10}"#, #"{"step":"shrink","skipped":true}"#, #"{"step":"read","done":false}"#,
                                  #"{"step":"sorted","game":"Root","role":"core","title":"Law of Root","firstPages":"The Law of Root"}"#,
                                  #"{"step":"ready","id":"abc","pages":32,"bytes":10}"#].joined(separator: "\n")
        let row = try JSONDecoder().decode(FoundRulebook.self, from: Data(law.utf8))
        var events: [ImportEvent] = []
        for try await e in server().importBook(row, game: "Root") { events.append(e) }
        XCTAssertEqual(events.count, 5)
        XCTAssertEqual(events.last, .ready(id: "abc", pages: 32, bytes: 10))
        XCTAssertEqual(FindStubAPI.bodies.last?["role"] as? String, "core")
        XCTAssertEqual(FindStubAPI.bodies.last?["game"] as? String, "Root")
    }

    func testAnImportCutShortOrFailedSaysWhere() async throws {
        let row = try JSONDecoder().decode(FoundRulebook.self, from: Data(law.utf8))
        FindStubAPI.importBody = #"{"step":"downloaded","bytes":10}"#
        do { for try await _ in server().importBook(row, game: nil) {}; XCTFail() } catch {
            XCTAssertEqual((error as? ImportFailure)?.message, "It stopped early. Try again.")
        }
        FindStubAPI.importBody = #"{"step":"failed","at":"shrink","message":"Couldn't process it. Try again.","openInBrowser":false}"#
        do { for try await _ in server().importBook(row, game: nil) {}; XCTFail() } catch {
            XCTAssertEqual((error as? ImportFailure)?.step, .shrink)
        }
    }
}
