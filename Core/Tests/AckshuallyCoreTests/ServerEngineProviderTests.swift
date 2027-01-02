import XCTest
@testable import AckshuallyCore

/// A fake ackshually server for the engine routes: answers `/v1/answer` 404 until the book is uploaded, then
/// streams `ndjson`. Records every request (method, path, body size).
final class EngineStubAPI: URLProtocol {
    nonisolated(unsafe) static var uploaded = Set<String>()
    nonisolated(unsafe) static var seen: [(method: String, path: String, bytes: Int)] = []
    nonisolated(unsafe) static var ndjson = ""
    /// `GET /v1/rulebooks/<id>`'s "ocr" object (JSON), nil for an older server that doesn't send one.
    nonisolated(unsafe) static var ocr: String? = #"{"state":"reading","pages":8,"done":3}"#
    /// Its "reading" object, nil for an older server.
    nonisolated(unsafe) static var reading: String?
    /// The books the server has under this id, with `copy` as their text (another account's).
    nonisolated(unsafe) static var knowsCopyOf = Set<String>()
    nonisolated(unsafe) static var copy = Data("%PDF-copy".utf8)

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }

    override func startLoading() {
        let method = request.httpMethod ?? "GET"
        let path = request.url?.path ?? ""
        var body = request.httpBody ?? Data()
        if body.isEmpty, let s = request.httpBodyStream {
            s.open()
            var buf = [UInt8](repeating: 0, count: 65536)
            while s.hasBytesAvailable { let n = s.read(&buf, maxLength: buf.count); if n <= 0 { break }; body.append(buf, count: n) }
            s.close()
        }
        Self.seen.append((method, path, body.count))
        func reply(_ status: Int, _ text: String, type: String = "application/json") {
            let r = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: ["content-type": type])!
            client?.urlProtocol(self, didReceive: r, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: Data(text.utf8))
            client?.urlProtocolDidFinishLoading(self)
        }
        switch (method, path) {
        case ("HEAD", let p) where p.hasPrefix("/v1/rulebooks/"):
            reply(Self.uploaded.contains(String(p.dropFirst("/v1/rulebooks/".count))) ? 200 : 404, "")
        case ("PUT", "/v1/rulebooks"):
            let id = ServerEngineProvider.books(for: AnswerRequest(pdf: body, documentTitle: "", question: "")).first!.id
            Self.uploaded.insert(id)
            reply(200, #"{"id":"\#(id)","pages":4}"#)
        case ("PUT", let p) where p.hasPrefix("/v1/rulebooks/"):
            let id = String(p.dropFirst("/v1/rulebooks/".count))
            guard body == Self.copy, Self.knowsCopyOf.contains(id) else { return reply(409, #"{"type":"error","error":{"type":"invalid_request_error","message":"x","code":"other_book"}}"#) }
            Self.uploaded.insert(id)
            reply(200, #"{"id":"\#(id)","pages":4}"#)
        case ("GET", let p) where p.hasPrefix("/v1/rulebooks/") && p.hasSuffix("/pages/0"):
            reply(200, "small picture", type: "image/jpeg")
        case ("GET", let p) where p.hasPrefix("/v1/rulebooks/") && p.hasSuffix("/pdf"):
            let id = String(p.dropFirst("/v1/rulebooks/".count).dropLast("/pdf".count))
            if Self.uploaded.contains(id) { reply(200, String(decoding: Self.copy, as: UTF8.self), type: "application/pdf") } else { reply(404, "") }
        case ("GET", let p) where p.hasPrefix("/v1/rulebooks/"):
            let id = String(p.dropFirst("/v1/rulebooks/".count))
            guard Self.uploaded.contains(id) else { return reply(404, #"{"id":"\#(id)","present":false}"#) }
            reply(200, #"{"id":"\#(id)","present":true\#(Self.ocr.map { ",\"ocr\":\($0)" } ?? "")\#(Self.reading.map { ",\"reading\":\($0)" } ?? "")}"#)
        case ("POST", let p) where p.hasPrefix("/v1/rulebooks/") && p.hasSuffix("/read"):
            reply(204, "")
        case ("DELETE", let p) where p.hasPrefix("/v1/rulebooks/"):
            Self.uploaded.remove(String(p.dropFirst("/v1/rulebooks/".count)))
            reply(204, "")
        case ("POST", "/v1/answer"):
            let books = (try? JSONSerialization.jsonObject(with: body) as? [String: Any])?["books"] as? [[String: Any]] ?? []
            if books.contains(where: { !Self.uploaded.contains($0["id"] as? String ?? "") }) {
                reply(404, #"{"type":"error","error":{"type":"not_found_error","message":"Unknown rulebook: upload it first"}}"#)
            } else {
                reply(200, Self.ndjson, type: "application/x-ndjson")
            }
        default:
            reply(404, "")
        }
    }

    override func stopLoading() {}
}

final class ServerEngineProviderTests: XCTestCase {
    static let lines = [
        #"{"type":"first_token"}"#,
        #"{"type":"restated_question","text":"Fourth plant?"}"#,
        #"{"type":"verdict","text":"No."}"#,
        #"{"type":"confidence","confidence":"stated"}"#,
        #"{"type":"evidence","step":0,"index":0,"evidence":{"page":2,"quote":"never own more than three plants","box":null}}"#,
        #"{"type":"highlight","target":{"kind":"step","step":0,"index":0},"evidence":{"page":2,"quote":"never own more than three plants","box":null},"outcome":{"kind":"matched","match":{"page":2,"errorRate":0,"rects":[{"x":0.1,"y":0.2,"w":0.5,"h":0.02}],"matchedText":"never own more than three plants","geometryScore":1,"layout":"continuous","coverage":1,"fragments":[],"layoutScore":null}}}"#,
        #"{"type":"step","index":0,"step":{"title":"Limit","text":"Three at most.","evidence":[{"page":2,"quote":"never own more than three plants","box":null}]}}"#,
        #"{"type":"completed","result":{"answer":{"restated_question":"Fourth plant?","verdict":"No.","confidence":"stated","branches":[],"assumptions":[],"steps":[{"title":"Limit","text":"Three at most.","evidence":[{"page":2,"quote":"never own more than three plants","box":null}]}],"needs_web":false},"rawText":"{}","usage":{"inputTokens":10,"outputTokens":5,"cacheCreationInputTokens":0,"cacheReadInputTokens":100,"cacheCreation1hInputTokens":0},"model":"claude-sonnet-5-5","stopReason":"end_turn","parseError":null,"retrieval":null}}"#,
    ]

    func testParserMapsEveryEventAndTheHighlight() throws {
        var p = NDJSONEventParser()
        let events = try Self.lines.flatMap { try p.consume($0) }
        XCTAssertEqual(events.count, 8)
        XCTAssertTrue(p.completed)
        guard case .highlight(let e, let o) = events[5], case .matched(let m)? = o else { return XCTFail("\(events[5])") }
        XCTAssertEqual(e.page, 2)
        XCTAssertEqual(m.rects, [NormalizedBox(x: 0.1, y: 0.2, w: 0.5, h: 0.02)])
        XCTAssertEqual(m.layout, .continuous)
        guard case .completed(let r) = events[7] else { return XCTFail() }
        XCTAssertEqual(r.answer?.verdict, "No.")
        XCTAssertEqual(r.usage.cacheReadInputTokens, 100)
        XCTAssertEqual(r.model, "claude-sonnet-5-5")
    }

    func testOutcomesNotMatchedAndOtherPage() {
        guard case .notMatched(let best, let reason)? = NDJSONEventParser.outcome(["kind": "not_matched", "bestErrorRate": 0.4, "reason": "best error 40%"]) else { return XCTFail() }
        XCTAssertEqual(best, 0.4)
        XCTAssertEqual(reason, "best error 40%")
        let other = NDJSONEventParser.outcome(["kind": "matched_other_page", "claimedPage": 3, "match": ["page": 4, "errorRate": 0, "rects": [], "matchedText": "x", "layout": "continuous", "coverage": 1, "fragments": []]])
        guard case .matchedOtherPage(let m, let claimed)? = other else { return XCTFail() }
        XCTAssertEqual(m.page, 4)
        XCTAssertEqual(claimed, 3)
    }

    func testStreamErrorLineThrows() {
        var p = NDJSONEventParser()
        XCTAssertThrowsError(try p.consume(#"{"type":"error","message":"boom"}"#))
    }

    /// First question: the server doesn't know the book → upload it (after a HEAD), ask again. Next question: no
    /// upload.
    func testUploadsAnUnknownBookOnceThenAnswers() async throws {
        EngineStubAPI.uploaded = []
        EngineStubAPI.seen = []
        EngineStubAPI.ndjson = Self.lines.joined(separator: "\n") + "\n"
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [EngineStubAPI.self]
        let provider = ServerEngineProvider(config: .init(baseURL: URL(string: "https://server.test")!, token: "ack_test"),
                                            session: URLSession(configuration: c))
        let pdf = Data("%PDF-1.7 fake".utf8)
        let request = AnswerRequest(pdf: pdf, documentTitle: "Power Plant Rush", question: "Fourth plant?")
        var events: [AnswerEvent] = []
        for try await e in provider.answer(request) { events.append(e) }
        XCTAssertEqual(events.count, 8)
        XCTAssertEqual(EngineStubAPI.seen.map { "\($0.method) \($0.path.hasPrefix("/v1/rulebooks/") ? "/v1/rulebooks/<id>" : $0.path)" },
                       ["POST /v1/answer", "HEAD /v1/rulebooks/<id>", "PUT /v1/rulebooks", "POST /v1/answer"])
        XCTAssertEqual(EngineStubAPI.seen[2].bytes, pdf.count)

        EngineStubAPI.seen = []
        for try await _ in provider.answer(request) {}
        XCTAssertEqual(EngineStubAPI.seen.map(\.method), ["POST"])
    }

    /// The device has the server's OCR'd copy of a book: it stays the same book. A server that has lost the original
    /// takes the copy as a book of its own, and the question still gets its answer.
    func testAnOCRdCopyIsSentUnderItsBooksID() async throws {
        let id = String(repeating: "a", count: 64)
        let own = RulebookServer.id(of: EngineStubAPI.copy)
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [EngineStubAPI.self]
        let provider = ServerEngineProvider(config: .init(baseURL: URL(string: "https://server.test")!, token: "ack_test"),
                                            session: URLSession(configuration: c))
        var request = AnswerRequest(pdf: EngineStubAPI.copy, documentTitle: "Root", question: "Draw?")
        request.sources = [RulebookSource(title: "Root", role: .core, pdf: EngineStubAPI.copy, id: id)]
        EngineStubAPI.ndjson = Self.lines.joined(separator: "\n") + "\n"
        for (known, uploaded) in [(Set([id]), Set([id])), ([], [own])] {
            EngineStubAPI.uploaded = []
            EngineStubAPI.seen = []
            EngineStubAPI.knowsCopyOf = known
            for try await _ in provider.answer(request) {}
            XCTAssertEqual(EngineStubAPI.uploaded, uploaded)
            XCTAssertEqual(EngineStubAPI.seen.last?.path, "/v1/answer")
        }
    }

    /// A viewer opening a book uploads it for its OCR progress while its first answer may be uploading it too: one
    /// HEAD and one PUT between them, not the whole PDF twice (ServerRouteUITests saw two PUTs).
    func testTheSameBookSentTwiceAtOnceGoesUpOnce() async throws {
        EngineStubAPI.uploaded = []
        EngineStubAPI.seen = []
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [EngineStubAPI.self]
        let session = URLSession(configuration: c)
        let base = URL(string: "https://server.test")!
        let pdf = Data("%PDF-1.7 twice".utf8)
        async let a = RulebookServer(baseURL: base, token: "t", session: session).upload(pdf)
        async let b = RulebookServer(baseURL: base, token: "t", session: session).upload(pdf)
        _ = try await (a, b)
        XCTAssertEqual(EngineStubAPI.seen.map(\.method), ["HEAD", "PUT"])
    }

    /// Several books: each is sent on its own (the server joins them), with the game and what's not in play.
    func testRequestBodyNamesEachBook() throws {
        let provider = ServerEngineProvider(config: .init(baseURL: URL(string: "https://server.test")!, token: "t"))
        let contents = RulebookContents(gameTitle: "Root", books: [("Law", .core, 10), ("Riverfolk", .addOn, 4)], notInPlay: ["Underworld"])
        let r = AnswerRequest(pdf: Data([0]), documentTitle: "Root", question: "Q", contents: contents,
                              sources: [RulebookSource(title: "Law", role: .core, pdf: Data([1])),
                                        RulebookSource(title: "Riverfolk", role: .addOn, pdf: Data([2]))])
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: provider.requestBody(for: r)) as? [String: Any])
        let books = try XCTUnwrap(body["books"] as? [[String: Any]])
        XCTAssertEqual(books.map { $0["title"] as? String }, ["Law", "Riverfolk"])
        XCTAssertEqual(books.map { $0["role"] as? String }, ["core", "add_on"])
        XCTAssertEqual((books[0]["id"] as? String)?.count, 64)
        XCTAssertEqual(body["gameTitle"] as? String, "Root")
        XCTAssertEqual(body["notInPlay"] as? [String], ["Underworld"])
        XCTAssertEqual(body["model"] as? String, "claude-sonnet-5-5")
        XCTAssertNil(body["language"])
        XCTAssertEqual(body["kinds"] as? Bool, true, "it can show needs_more and points")
        var french = r
        french.answerLanguage = "fr"
        let frenchBody = try XCTUnwrap(JSONSerialization.jsonObject(with: provider.requestBody(for: french)) as? [String: Any])
        XCTAssertEqual(frenchBody["language"] as? String, "fr")
        XCTAssertNil(body["spoken"], "evals ask for none")
        var spoken = r
        spoken.spoken = true
        let spokenBody = try XCTUnwrap(JSONSerialization.jsonObject(with: provider.requestBody(for: spoken)) as? [String: Any])
        XCTAssertEqual(spokenBody["spoken"] as? Bool, true)
        XCTAssertEqual(spokenBody["aloud"] as? Bool, false, "typed")
        var parser = NDJSONEventParser()
        guard case .confidence(.needsMore)? = try parser.consume(#"{"type":"confidence","confidence":"needs_more"}"#).first,
              case .step(0, let step)? = try parser.consume(#"{"type":"step","index":0,"step":{"title":"Trees","text":"","points":18,"evidence":[]}}"#).first else {
            return XCTFail("needs_more and a step's points stream")
        }
        XCTAssertEqual(step.points, 18)
        guard case .spokenAnswer("Because.")? = try parser.consume(#"{"type":"spoken_answer","text":"Because."}"#).first else {
            return XCTFail("the spoken reason streams")
        }
    }

    /// A long session (owner's bug: the 21st question got "history: up to 20 turns"): only the most recent
    /// `AnswerRequest.maxHistoryTurns` turns are sent, oldest first; the Claude provider gets the same ones.
    func testLongSessionSendsOnlyTheMostRecentTurns() throws {
        let turns = (1...25).map { Turn(question: "Q\($0)", answer: nil, rawAssistantText: "{\"n\":\($0)}") }
        let cap = AnswerRequest.maxHistoryTurns
        XCTAssertLessThanOrEqual(cap, 20, "the server keeps at most 20")
        let expected = (26 - cap...25).map { "Q\($0)" }
        var r = AnswerRequest(pdf: Data([0]), documentTitle: "Root", question: "Q26", history: turns)
        XCTAssertEqual(r.history.map(\.question), expected)
        let provider = ServerEngineProvider(config: .init(baseURL: URL(string: "https://server.test")!, token: "t"))
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: provider.requestBody(for: r)) as? [String: Any])
        let history = try XCTUnwrap(body["history"] as? [[String: Any]])
        XCTAssertEqual(history.map { $0["question"] as? String }, expected)
        XCTAssertEqual(history.last?["rawAssistantText"] as? String, "{\"n\":25}")
        // Set later (the app builds the request, then fills in options): trimmed the same way.
        r.history = turns
        XCTAssertEqual(r.history.map(\.question), expected)
    }

    /// Past the cap the first turn sent moves in steps (5), not by one each question: between two steps every
    /// request starts like the one before, so the prompt cache holds (owner's $5 day, 2026-12-05).
    func testLongSessionWindowMovesInSteps() {
        let first = { (n: Int) in AnswerRequest.keptHistory((1...n).map { Turn(question: "Q\($0)", answer: nil, rawAssistantText: "") }).first?.question }
        XCTAssertEqual((1...10).map(first), Array(repeating: "Q1", count: 10))
        XCTAssertEqual((11...15).map(first), Array(repeating: "Q6", count: 5))
        XCTAssertEqual((16...20).map(first), Array(repeating: "Q11", count: 5))
        for n in 1...40 {
            let kept = AnswerRequest.keptHistory((1...n).map { Turn(question: "Q\($0)", answer: nil, rawAssistantText: "") })
            XCTAssertLessThanOrEqual(kept.count, AnswerRequest.maxHistoryTurns)
            XCTAssertEqual(kept.last?.question, "Q\(n)")
        }
    }

    // MARK: Rulebook routes (#56: OCR progress, the OCR'd copy, forgetting a removed book)

    private func server() -> RulebookServer {
        let c = URLSessionConfiguration.ephemeral
        c.protocolClasses = [EngineStubAPI.self]
        return RulebookServer(baseURL: URL(string: "https://example.test")!, token: "t", session: URLSession(configuration: c))
    }

    func testOCRStatusCopyAndForget() async throws {
        EngineStubAPI.uploaded = []
        EngineStubAPI.seen = []
        EngineStubAPI.ocr = #"{"state":"reading","pages":8,"done":3}"#
        let pdf = Data("%PDF-scan".utf8)
        let id = RulebookServer.id(of: pdf)
        let s = server()
        let missing = try await s.status(id: id)
        XCTAssertNil(missing, "not uploaded yet")
        try await s.upload(pdf)
        try await s.upload(pdf)
        XCTAssertEqual(EngineStubAPI.seen.filter { $0.method == "PUT" }.count, 1, "uploaded once")
        let status = try await s.status(id: id)
        XCTAssertEqual(status, ServerOCRStatus(state: .reading, pages: 8, done: 3))
        XCTAssertEqual(status?.isWorking, true)
        let copy = try await s.copy(id: id)
        XCTAssertEqual(copy, EngineStubAPI.copy)
        let cover = try await s.cover(id: id)
        XCTAssertEqual(cover, Data("small picture".utf8))
        try await s.forget(id: id)
        let gone = try await s.status(id: id)
        XCTAssertNil(gone)
        try await s.forget(id: id)  // already gone: fine
    }

    /// A book is read before its first question; one that couldn't be is tried again.
    func testReadingStatusAndReadingAgain() async throws {
        EngineStubAPI.uploaded = []
        EngineStubAPI.reading = #"{"state":"reading","pages":283,"seconds":110}"#
        defer { EngineStubAPI.reading = nil }
        let pdf = Data("%PDF-long".utf8), s = server(), id = RulebookServer.id(of: pdf)
        try await s.upload(pdf)
        let status = try await s.status(id: id)
        XCTAssertEqual(status?.reading, .init(state: .reading, pages: 283, seconds: 110))
        try await s.readAgain(id: id)
        XCTAssertTrue(EngineStubAPI.seen.contains { $0.method == "POST" && $0.path == "/v1/rulebooks/\(id)/read" })
    }

    func testOCRStatusFromAnOlderOrNewerServer() async throws {
        EngineStubAPI.uploaded = []
        let pdf = Data("%PDF-text".utf8)
        let s = server()
        try await s.upload(pdf)
        EngineStubAPI.ocr = nil
        let older = try await s.status(id: RulebookServer.id(of: pdf))
        XCTAssertEqual(older?.state, .off)
        EngineStubAPI.ocr = #"{"state":"thinking","pages":2,"done":0}"#
        let newer = try await s.status(id: RulebookServer.id(of: pdf))
        XCTAssertEqual(newer?.state, .unknown)
        XCTAssertEqual(newer?.isWorking, false)
        // S14: the words of a scan's first pages, as soon as the server has read them.
        EngineStubAPI.ocr = #"{"state":"reading","pages":8,"done":2,"firstPages":"POWER GRID\nRULEBOOK"}"#
        let lead = try await s.status(id: RulebookServer.id(of: pdf))
        XCTAssertEqual(lead, ServerOCRStatus(state: .reading, pages: 8, done: 2, firstPages: "POWER GRID\nRULEBOOK"))
        let done = ServerOCRStatus(state: .done, pages: 3, done: 3)
        XCTAssertTrue(done.hasCopy)
        XCTAssertFalse(ServerOCRStatus(state: .done).hasCopy)
    }
}
