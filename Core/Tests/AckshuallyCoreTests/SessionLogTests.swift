import XCTest
@testable import AckshuallyCore

/// S12: a game's sessions, the one-ongoing rule, recording answers and ratings, the conversation
/// context, and the file round trip.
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

    func testStartingASessionEndsTheOngoingOne() {
        var log = SessionLog(gameID: "root.pdf")
        XCTAssertNil(log.ongoing)
        let first = log.start(books: [core, riverfolk], at: t0)
        XCTAssertEqual(log.ongoing?.id, first.id)
        XCTAssertEqual(log.ongoing?.addOnTitles, ["Riverfolk"])
        let second = log.start(books: [core], at: t0 + 3600)
        XCTAssertEqual(log.ongoing?.id, second.id, "one ongoing session per game")
        XCTAssertEqual(log.sessions.filter(\.isOngoing).count, 1)
        XCTAssertEqual(log.session(first.id)?.ended, t0 + 3600, "the old one ends when the new one starts")
        XCTAssertEqual(log.past.map(\.id), [first.id])
    }

    func testEndAndResume() {
        var log = SessionLog(gameID: "root.pdf")
        let a = log.start(books: [core], at: t0)
        log.end(a.id, at: t0 + 10)
        XCTAssertNil(log.ongoing)
        log.end(a.id, at: t0 + 20)
        XCTAssertEqual(log.session(a.id)?.ended, t0 + 10, "ending twice keeps the first end")
        let b = log.start(books: [core], at: t0 + 100)
        log.resume(a.id, at: t0 + 200)
        XCTAssertEqual(log.ongoing?.id, a.id, "resuming a past session makes it the ongoing one")
        XCTAssertEqual(log.session(b.id)?.ended, t0 + 200, "and ends the other")
        XCTAssertEqual(log.past.map(\.id), [b.id])
        log.resume(a.id, at: t0 + 300)
        XCTAssertNil(log.session(b.id).flatMap { $0.isOngoing ? $0 : nil }, "resuming the ongoing one changes nothing")
    }

    func testPastSessionsNewestFirst() {
        var log = SessionLog(gameID: "g")
        let a = log.start(books: [core], at: t0)
        let b = log.start(books: [core], at: t0 + 10)
        let c = log.start(books: [core], at: t0 + 20)
        XCTAssertEqual(log.past.map(\.id), [b.id, a.id])
        XCTAssertEqual(log.ongoing?.id, c.id)
    }

    func testRecordRateAndReplace() {
        var log = SessionLog(gameID: "g")
        let s = log.start(books: [core, riverfolk], at: t0)
        var t = turn("q1")
        log.record(t, in: s.id)
        log.record(turn("q2", at: 5), in: s.id)
        log.rate(t.id, true, in: s.id)
        XCTAssertEqual(log.ongoing?.turns.map(\.question), ["q1", "q2"])
        XCTAssertEqual(log.ongoing?.turn(t.id)?.rating, true)
        t.question = "q1 again"
        log.record(t, in: s.id)
        XCTAssertEqual(log.ongoing?.turns.count, 2, "the same turn replaces itself")
        log.rate(t.id, nil, in: s.id)
        XCTAssertNil(log.ongoing?.turn(t.id)?.rating)
        log.record(turn("lost"), in: UUID())
        XCTAssertEqual(log.ongoing?.turns.count, 2, "an unknown session records nothing")
    }

    func testGoodAnswersAreTheThumbsUpOnesNewestFirst() {
        var log = SessionLog(gameID: "g")
        let a = log.start(books: [core], at: t0)
        let t1 = turn("q1", at: 1), t2 = turn("q2", at: 2), t3 = turn("q3", at: 3)
        log.record(t1, in: a.id)
        log.record(t2, in: a.id)
        log.rate(t1.id, true, in: a.id)
        log.rate(t2.id, false, in: a.id)
        let b = log.start(books: [core], at: t0 + 100)
        log.record(t3, in: b.id)
        log.rate(t3.id, true, in: b.id)
        XCTAssertEqual(log.goodAnswers.map(\.turn.question), ["q3", "q1"], "👍 only, most recently asked first")
        XCTAssertEqual(log.goodAnswers.map(\.session.id), [b.id, a.id])
        log.rate(t3.id, nil, in: b.id)
        XCTAssertEqual(log.goodAnswers.map(\.turn.id), [t1.id], "a cleared rating leaves the list; the turn keeps its id")
    }

    /// Follow-ups replay the session's turns asked about the same document; a change of books starts again.
    func testContextIsTheLatestRunWithTheSameBooks() {
        var log = SessionLog(gameID: "g")
        let s = log.start(books: [core, riverfolk], at: t0)
        log.record(turn("old", books: ["root.pdf", "riverfolk.pdf"]), in: s.id)
        log.record(turn("without riverfolk", books: ["root.pdf"], at: 1), in: s.id)
        log.record(turn("a", books: ["root.pdf", "riverfolk.pdf"], at: 2), in: s.id)
        log.record(turn("b", books: ["root.pdf", "riverfolk.pdf"], at: 3), in: s.id)
        let session = log.ongoing!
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
        log.rate(t.id, false, in: s.id)
        log.end(s.id, at: t0 + 60)
        let back = try SessionLog(data: log.data())
        XCTAssertEqual(back, log)
        XCTAssertEqual(back.version, SessionLog.currentVersion)
        XCTAssertEqual(back.past.first?.turns.first?.answer.branches.first?.condition, "Not your turn")
        XCTAssertEqual(back.past.first?.turns.first?.answer.steps.first?.evidence.first?.page, 12)
    }
}
