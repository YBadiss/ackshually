import XCTest
import AckshuallyCore
@testable import Ackshually

/// The questions a game keeps, in the app's models: saved with their answer (and never before), the last answer back on
/// screen for an evening, a question following the answer on screen, ratings, the list of past questions, deleting a
/// game with its questions (and Undo), the files on disk, and libraries from before them.
@MainActor
final class SessionsModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var providers: ScriptedProviders!
    private var library: LibraryModel!
    private let id = Library.sampleFileName

    override func setUp() async throws {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "sessions-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        providers = ScriptedProviders()
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
        library.seedSample()
    }

    /// What the next launch reads.
    private func relaunch() {
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
    }

    /// Back to My Games, then a tap on the game.
    @discardableResult
    private func open() throws -> ViewerModel {
        library.navigationPath = []
        library.navigationPath = [.game(id)]
        return try XCTUnwrap(library.current)
    }

    private var log: SessionLog { library.sessions.log(id) }

    /// Asks `q` and streams the battery answer to completion.
    private func answer(_ v: ViewerModel, _ q: String = batteryQuestion) async {
        await ask(v, q, providers.provider)
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("answered") { v.session.phase == .done }
    }

    /// A question answered `hours` ago, saved by an earlier launch.
    private func asked(hoursAgo hours: Double, _ question: String = batteryQuestion, books: [String]? = nil) -> SessionTurn {
        let turn = SessionTurn(asked: .now - hours * 3600, question: question, answer: battery, rawAssistantText: "{raw}", books: books ?? [id])
        library.sessions.record(.answered(turn), in: UUID(), of: library.game(id)!)
        return turn
    }

    // MARK: Saving

    func testNothingIsSavedBeforeAnAnswer() async throws {
        let v = try open()
        await ask(v, batteryQuestion, providers.provider)
        XCTAssertTrue(log.isEmpty)
        v.session.stop()
        _ = try open()
        XCTAssertTrue(log.isEmpty)
        XCTAssertTrue(storage.loadSessions().isEmpty)
    }

    func testAnswersAndRatingsAreSavedAsTheyHappen() async throws {
        let v = try open()
        await answer(v)
        let turn = try XCTUnwrap(log.answers.first?.turn)
        XCTAssertEqual(turn.id, v.session.answer?.id, "the answer keeps its turn's id")
        XCTAssertEqual(turn.question, batteryQuestion)
        XCTAssertEqual(turn.answer, battery, "the full answer: verdict, steps with their pages, branches")
        XCTAssertEqual(turn.rawAssistantText, "{raw}")
        XCTAssertEqual(turn.books, [id])
        XCTAssertEqual(turn.model, "scripted")
        v.session.rate(true)
        XCTAssertEqual(log.answers.first?.turn.rating, true)
        v.session.rate(true)
        XCTAssertNil(log.answers.first?.turn.rating, "tapping 👍 again clears it")
        v.session.rate(false)

        relaunch()
        XCTAssertEqual(log.answers.map(\.turn.rating), [false])
    }

    // MARK: Opening the game again

    /// The next question follows the answer on screen, also after a relaunch (the viewer is new, the conversation isn't).
    func testTheLastAnswerIsBackAndTheNextQuestionFollowsIt() async throws {
        let v = try open()
        await answer(v)
        relaunch()
        let again = try open()
        XCTAssertFalse(again === v)
        XCTAssertEqual(again.session.answer?.id, v.session.answer?.id)
        XCTAssertEqual(again.asking.content.state, .answered, "the short answer, not said")
        await ask(again, "and with two batteries?", providers.provider)
        let request = try XCTUnwrap(providers.provider.requests.last)
        XCTAssertEqual(request.history.map(\.question), [batteryQuestion])
        XCTAssertEqual(request.history.first?.rawAssistantText, "{raw}")
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("answered") { again.session.phase == .done }
        XCTAssertEqual(log.sessions.count, 1, "one conversation")
        XCTAssertEqual(log.sessions.first?.turns.count, 2)
    }

    func testAfterAnEveningTheScreenIsBlankAndTheNextQuestionFollowsNothing() async throws {
        _ = asked(hoursAgo: 4.1)
        let v = try open()
        XCTAssertNil(v.session.answer)
        XCTAssertEqual(v.asking.content.state, .ready)
        await answer(v, "a new one")
        XCTAssertEqual(providers.provider.requests.last?.history.count, 0)
        XCTAssertEqual(log.sessions.count, 2)
    }

    func testWithinAnEveningItIsStillThere() throws {
        let turn = asked(hoursAgo: 3.9)
        XCTAssertEqual(try open().session.answer?.id, turn.id)
    }

    /// Left open on the table overnight: coming back from My Games starts blank too.
    func testAViewerStillOpenForgetsAnOldAnswer() throws {
        let turn = asked(hoursAgo: 1)
        let v = try open()
        XCTAssertEqual(v.session.answer?.id, turn.id)
        library.sessions.removeAll()
        _ = asked(hoursAgo: 12)
        XCTAssertTrue(try open() === v)
        XCTAssertNil(v.session.answer)
    }

    // MARK: Past questions

    func testAnEarlierAnswerComesBackAndTheNextQuestionFollowsIt() async throws {
        let old = asked(hoursAgo: 50, "the old one")
        let v = try open()
        await answer(v, "tonight's")
        library.showAnswer(old.id, in: id)
        XCTAssertEqual(v.session.answer?.id, old.id)
        XCTAssertEqual(v.asking.content.state, .answered)
        v.session.rate(true)
        XCTAssertEqual(log.session(of: old.id)?.turn(old.id)?.rating, true)
        await answer(v, "about the old one")
        XCTAssertEqual(providers.provider.requests.last?.history.map(\.question), ["the old one"])
        XCTAssertEqual(log.session(of: old.id)?.turns.count, 2)
        XCTAssertEqual(log.sessions.count, 2)
    }

    func testAQuestionFromTheMiddleOfAConversationForgetsWhatCameAfter() async throws {
        let v = try open()
        await answer(v, "one")
        let one = try XCTUnwrap(v.session.answer?.id)
        await answer(v, "two")
        library.showAnswer(one, in: id)
        await answer(v, "about one")
        XCTAssertEqual(providers.provider.requests.last?.history.map(\.question), ["one"])
        XCTAssertEqual(log.answers.count, 3, "nothing is lost")
    }

    func testTheListHasGoodAnswersFirstThenTheOthersByDay() {
        let now = Date.now
        func turn(_ q: String, daysAgo: Double, rating: Bool? = nil) -> SessionTurn {
            var a = battery
            a.restatedQuestion = q
            return SessionTurn(asked: now - daysAgo * 86_400, question: q, answer: a, rawAssistantText: "", books: [id], rating: rating)
        }
        var log = SessionLog(gameID: id)
        let turns = [turn("liked", daysAgo: 9, rating: true), turn("old", daysAgo: 8), turn("yesterday 1", daysAgo: 1.001), turn("yesterday 2", daysAgo: 1)]
        for t in turns { log.record(t, in: UUID(), books: []) }
        let list = PastQuestionsContent(log, current: turns[1].id, now: now)
        XCTAssertEqual(list.good.map(\.question), ["liked"])
        XCTAssertEqual(list.days.map { $0.questions.map(\.question) }, [["yesterday 2", "yesterday 1"], ["old"]])
        XCTAssertEqual(list.days.first?.title, "Yesterday")
        XCTAssertEqual(list.days.flatMap(\.questions).filter(\.isCurrent).map(\.question), ["old"])
        XCTAssertTrue(PastQuestionsContent(SessionLog(gameID: id), current: nil).isEmpty)
    }

    func testDayLabels() {
        let cal = Calendar(identifier: .gregorian)
        let now = cal.date(from: DateComponents(year: 2026, month: 11, day: 28, hour: 22))!
        func label(_ day: Int, _ hour: Int, year: Int = 2026) -> String {
            cal.date(from: DateComponents(year: year, month: 11, day: day, hour: hour))!.dayLabel(now: now, calendar: cal)
        }
        XCTAssertEqual(label(28, 20), "Tonight")
        XCTAssertEqual(label(28, 14), "Today")
        XCTAssertEqual(label(27, 20), "Yesterday")
        XCTAssertEqual(label(24, 20), "Tuesday")
        XCTAssertFalse(label(10, 20).contains("2026"))
        XCTAssertTrue(label(10, 20, year: 2025).contains("2025"))
    }

    // MARK: Deleting

    func testDeletingAGameDeletesItsSessionsAndUndoBringsThemBack() async throws {
        let v = try open()
        await answer(v)
        library.delete(library.games)
        XCTAssertTrue(library.sessions.logs.isEmpty)
        XCTAssertTrue(storage.loadSessions().isEmpty, "the log is deleted")
        XCTAssertTrue(library.path.isEmpty)
        library.undo(try XCTUnwrap(library.undoBar))
        XCTAssertEqual(log.answers.count, 1)
        XCTAssertEqual(storage.loadSessions().count, 1, "and saved again")
    }

    // MARK: Files

    func testSessionFilesRoundTripNextToTheIndex() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "sessions-files-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: folder) }
        // Whole seconds: the file keeps ISO 8601 dates.
        let t0 = Date(timeIntervalSince1970: 1_800_000_000)
        var log = SessionLog(gameID: "root: law.pdf")
        log.record(SessionTurn(asked: t0, question: "q", answer: battery, rawAssistantText: "{}", books: ["root: law.pdf"]), in: UUID(),
                   books: [LibraryBook(fileName: "root: law.pdf", title: "Law of Root")])
        Library.save(log, in: folder)
        XCTAssertEqual(Library.sessionsURL(gameID: log.gameID, in: folder).lastPathComponent, "root_ law.pdf.json")
        XCTAssertEqual(Library.loadSessions(in: folder), [log])
        Library.deleteSessions(gameID: log.gameID, in: folder)
        XCTAssertTrue(Library.loadSessions(in: folder).isEmpty)
    }

    /// Libraries from before sessions: no Sessions folder, no logs; the games are untouched.
    func testALibraryWithoutSessionsLoadsWithNone() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "sessions-legacy-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        XCTAssertTrue(Library.loadSessions(in: folder).isEmpty)
        let launching = LibraryModel(dependencies: .inMemory(library: storage, providers: providers), loadIndex: false)
        await launching.load()
        XCTAssertEqual(launching.games.map(\.id), [id])
        XCTAssertTrue(launching.sessions.logs.isEmpty)
    }

    func testExportCarriesTheGameAndItsSessions() async throws {
        let v = try open()
        await answer(v)
        let export = GameExport(game: try XCTUnwrap(library.game(id)), sessions: library.sessions.log(id))
        XCTAssertEqual(export.fileName, "Power plant rush.json")
        let decoded = try JSONDecoder.iso8601.decode(GameExport.self, from: export.data())
        XCTAssertEqual(decoded.sessions.answers.first?.turn.answer, battery)
        XCTAssertEqual(decoded.game.id, id)
    }
}

private extension JSONDecoder {
    static var iso8601: JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }
}
