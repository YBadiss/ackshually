import XCTest
@testable import AckshuallyCore

/// A game's conversations: recording answers and ratings, what a game opens on, the context of a follow-up, and the
/// file round trip.
final class SessionLogTests: XCTestCase {
    private let t0 = Date(timeIntervalSince1970: 1_800_000_000)
    private let core = LibraryBook(fileName: "root.pdf", title: "Law of Root")
    private let riverfolk = LibraryBook(fileName: "riverfolk.pdf", title: "Riverfolk", role: .addOn, ticked: true)
    private let answer = Answer(restatedQuestion: "Services mid-battle?", verdict: "Yes, on your turn.", confidence: .stated,
                                branches: [Branch(condition: "Not your turn", verdict: "No.")],
                                steps: [Step(title: "Services", text: "Any time on your turn.", evidence: [Evidence(page: 12, quote: "any time")])])

    private func turn(_ q: String, books: [String] = ["root.pdf", "riverfolk.pdf"], at offset: TimeInterval = 0) -> SessionTurn {
        SessionTurn(asked: t0 + offset, question: q, answer: answer, rawAssistantText: "{\(q)}", books: books)
    }

    private let both = ["root.pdf", "riverfolk.pdf"]

    func testAConversationStartsWithItsFirstAnswer() {
        var log = SessionLog(gameID: "root.pdf")
        let first = UUID(), second = UUID()
        log.record(turn("q1"), in: first, books: [core, riverfolk], language: "en")
        log.record(turn("q2", at: 5), in: first, books: [core, riverfolk], language: "en")
        XCTAssertEqual(log.sessions.map(\.turns.count), [2])
        XCTAssertEqual(log.session(first)?.addOnTitles, ["Riverfolk"])
        XCTAssertEqual(log.session(first)?.started, t0)
        log.record(turn("q3", books: ["root.pdf"], at: 9), in: second, books: [core])
        XCTAssertEqual(log.sessions.filter(\.isOngoing).map(\.id), [second], "older apps expect one ongoing session")
        XCTAssertEqual(log.session(first)?.ended, t0 + 9)
        log.record(turn("q4", at: 20), in: first, books: [core, riverfolk])
        XCTAssertEqual(log.sessions.filter(\.isOngoing).map(\.id), [first], "following an older answer picks its conversation up again")
        XCTAssertEqual(log.answers.map(\.turn.question), ["q4", "q3", "q2", "q1"], "most recently asked first")
    }

    func testTheSameAnswerReplacesItself() {
        var log = SessionLog(gameID: "g")
        let id = UUID()
        var t = turn("q1")
        log.record(t, in: id, books: [core])
        t.question = "q1 again"
        log.record(t, in: id, books: [core])
        XCTAssertEqual(log.answers.map(\.turn.question), ["q1 again"])
    }

    /// Opening a game brings its last answer back for an evening, if it was about the same books.
    func testRecent() {
        var log = SessionLog(gameID: "g")
        XCTAssertNil(log.recent(files: both, now: t0))
        log.record(turn("q1"), in: UUID(), books: [core, riverfolk])
        XCTAssertEqual(log.recent(files: both, now: t0 + 3 * 3600)?.turn.question, "q1")
        XCTAssertNil(log.recent(files: both, now: t0 + 4 * 3600))
        XCTAssertNil(log.recent(files: ["root.pdf"], now: t0 + 60), "other books")
    }

    /// Follow-ups replay the session's turns asked about the same document; a change of books starts again.
    func testContextIsTheLatestRunWithTheSameBooks() {
        var log = SessionLog(gameID: "g")
        let s = log.start(books: [core, riverfolk], at: t0)
        log.record(turn("old", books: ["root.pdf", "riverfolk.pdf"]), in: s.id)
        log.record(turn("without riverfolk", books: ["root.pdf"], at: 1), in: s.id)
        log.record(turn("a", books: ["root.pdf", "riverfolk.pdf"], at: 2), in: s.id)
        log.record(turn("b", books: ["root.pdf", "riverfolk.pdf"], at: 3), in: s.id)
        let session = log.sessions.last!
        XCTAssertEqual(session.context(for: ["root.pdf", "riverfolk.pdf"]).map(\.question), ["a", "b"])
        XCTAssertEqual(session.context(for: ["root.pdf", "riverfolk.pdf"]).last?.rawAssistantText, "{b}")
        XCTAssertEqual(session.context(for: ["root.pdf"]).map(\.question), [], "the latest turns used other books")
        XCTAssertEqual(GameSession(books: [core]).context(for: ["root.pdf"]).count, 0)
    }

    func testFileRoundTrip() throws {
        var log = SessionLog(gameID: "root.pdf")
        let s = log.start(books: [core, riverfolk], at: t0)
        var t = turn("q1")
        t.model = "claude-sonnet-5-5"
        t.usage = TokenUsage(inputTokens: 10, outputTokens: 20)
        log.record(t, in: s.id)
        let back = try SessionLog(data: log.data())
        XCTAssertEqual(back, log)
        XCTAssertEqual(back.version, SessionLog.currentVersion)
        XCTAssertEqual(back.sessions.first?.turns.first?.answer.branches.first?.condition, "Not your turn")
        XCTAssertEqual(back.sessions.first?.turns.first?.answer.steps.first?.evidence.first?.page, 12)
    }

    /// Answers used to carry a 👍/👎 (until 2027-01-02): files with one still open.
    func testALogWithRatingsStillOpens() throws {
        var log = SessionLog(gameID: "root.pdf")
        log.record(turn("q1"), in: UUID(), books: [core])
        let file = String(decoding: try log.data(), as: UTF8.self)
        let rated = file.replacingOccurrences(of: "\"question\" : \"q1\"", with: "\"rating\" : true, \"question\" : \"q1\"")
        XCTAssertNotEqual(rated, file)
        XCTAssertEqual(try SessionLog(data: Data(rated.utf8)), log)
    }
}
