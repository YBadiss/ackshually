import XCTest
import AckshuallyCore
@testable import Ackshually

/// Sessions (S12) in the app's models: starting, continuing and ending them from the game page (S13), the one ongoing
/// session per game, recording answers and ratings as they happen, the conversation context coming from the saved
/// session (even after a relaunch), past sessions read-only until resumed, the 👍 answers, deleting a game with its
/// sessions (and Undo), the files on disk, and libraries from before sessions.
@MainActor
final class SessionsModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var providers: ScriptedProviders!
    private var library: LibraryModel!
    private let id = Library.sampleFileName
    private var page: GameRoute { .game(id: id) }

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

    /// The game page → Start Session: the one-book sample opens at once.
    @discardableResult
    private func start() throws -> ViewerModel {
        library.navigationPath = [page]
        library.startSession(id)
        return try XCTUnwrap(library.current)
    }

    private var ongoing: GameSession? { library.sessions.ongoing(id) }

    /// Asks `q` and streams the battery answer to completion.
    private func answer(_ v: ViewerModel, _ q: String = batteryQuestion) async {
        await ask(v, q, providers.provider)
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("answered") { v.session.phase == .done }
    }

    // MARK: Starting, continuing, ending

    func testStartSessionPushesTheViewerAboveTheGamePage() throws {
        library.navigationPath = [page]
        XCTAssertNil(library.current, "the game page alone: no viewer")
        let v = try start()
        let s = try XCTUnwrap(ongoing)
        XCTAssertEqual(library.path, [page, .session(gameID: id, id: s.id)])
        XCTAssertTrue(library.viewer(for: .session(gameID: id, id: s.id)) === v)
        XCTAssertEqual(s.books.map(\.fileName), [id])
        XCTAssertFalse(v.session.isReadOnly)
        library.navigationPath = [page]
        XCTAssertEqual(library.path, [page], "Back from the viewer lands on the game page")
    }

    /// One ongoing session per game: Start Session ends the old one (the page asked first) and its viewer becomes
    /// read-only.
    func testStartingAgainEndsTheOngoingSession() throws {
        let first = try start()
        let firstID = try XCTUnwrap(ongoing?.id)
        library.navigationPath = [page]
        let second = try start()
        XCTAssertFalse(first === second)
        XCTAssertNotEqual(ongoing?.id, firstID)
        XCTAssertEqual(library.sessions.log(id).past.map(\.id), [firstID])
        XCTAssertTrue(first.session.isReadOnly, "the old session's viewer is past now")
        XCTAssertEqual(library.sessions.log(id).sessions.filter(\.isOngoing).count, 1)
    }

    /// End Session from the viewer (⋯) goes back to the game page; the session is past and read-only.
    func testEndSessionFromTheViewerGoesBackToTheGamePage() throws {
        let v = try start()
        let s = try XCTUnwrap(ongoing)
        library.endSession(id, s.id)
        XCTAssertEqual(library.path, [page])
        XCTAssertNil(ongoing)
        XCTAssertEqual(library.sessions.log(id).past.first?.id, s.id)
        XCTAssertTrue(v.session.isReadOnly)
        XCTAssertFalse(v.session.canFollowUp)
        XCTAssertTrue(library.playing.isEmpty, "no longer in My Games' Playing section")
    }

    func testPlayingSectionListsOngoingSessionsAndResumesInOneTap() throws {
        try start()
        let s = try XCTUnwrap(ongoing)
        library.navigationPath = []
        XCTAssertEqual(library.playing.map(\.gameID), [id])
        XCTAssertEqual(library.playing.first?.detail, "\(s.dayLabel()) · No questions yet")
        library.open(id, s.id)
        XCTAssertEqual(library.path, [page, .session(gameID: id, id: s.id)], "the game page sits under it, for Back")
        XCTAssertNotNil(library.current)
    }

    // MARK: Recording

    func testAnswersAndRatingsAreSavedAsTheyHappen() async throws {
        let v = try start()
        await answer(v)
        let turn = try XCTUnwrap(ongoing?.turns.first)
        XCTAssertEqual(turn.id, v.session.answer?.id, "the answer keeps its turn's id")
        XCTAssertEqual(turn.question, batteryQuestion)
        XCTAssertEqual(turn.answer, battery, "the full answer: verdict, steps with their pages, branches")
        XCTAssertEqual(turn.rawAssistantText, "{raw}")
        XCTAssertEqual(turn.books, [id])
        XCTAssertEqual(turn.model, "scripted")
        v.session.rate(true)
        XCTAssertEqual(ongoing?.turns.first?.rating, true)
        v.session.rate(true)
        XCTAssertNil(ongoing?.turns.first?.rating, "tapping 👍 again clears it")
        v.session.rate(false)

        relaunch()
        let saved = try XCTUnwrap(library.sessions.ongoing(id))
        XCTAssertEqual(saved.turns.count, 1, "saved in the game's log")
        XCTAssertEqual(saved.turns.first?.rating, false)
    }

    /// Follow-ups replay the session's conversation, also after a relaunch (the viewer is new, the session isn't).
    func testTheConversationComesFromTheSession() async throws {
        let v = try start()
        await answer(v)
        relaunch()
        let s = try XCTUnwrap(ongoing)
        library.open(id, s.id)
        let reopened = try XCTUnwrap(library.current)
        XCTAssertFalse(reopened === v)
        XCTAssertEqual(reopened.session.answer?.id, s.turns.last?.id, "its latest answer is on the sheet")
        XCTAssertTrue(reopened.sheetVisible)
        await ask(reopened, "and with two batteries?", providers.provider)
        let request = try XCTUnwrap(providers.provider.requests.last)
        XCTAssertEqual(request.history.map(\.question), [batteryQuestion], "the follow-up carries the session's turns")
        XCTAssertEqual(request.history.first?.rawAssistantText, "{raw}")
    }

    // MARK: Past sessions

    func testAPastSessionIsReadOnlyUntilResumed() async throws {
        let v = try start()
        await answer(v)
        let past = try XCTUnwrap(ongoing)
        library.endSession(id, past.id)
        library.open(id, past.id)
        XCTAssertTrue(library.current === v)
        XCTAssertTrue(v.session.isReadOnly)
        let asked = providers.provider.requests.count
        v.session.ask("one more?")
        XCTAssertEqual(providers.provider.requests.count, asked, "a past session takes no questions")
        v.session.rate(true)
        XCTAssertEqual(library.sessions.session(id, past.id)?.turns.first?.rating, true, "but its answers can still be rated")

        library.resumeSession(id, past.id)
        XCTAssertEqual(ongoing?.id, past.id)
        XCTAssertFalse(v.session.isReadOnly)
        XCTAssertTrue(v.session.canFollowUp)
    }

    /// Resume while another session is ongoing (after "End Tonight's Session?"): the other one ends.
    func testResumingEndsTheOtherOngoingSession() throws {
        try start()
        let old = try XCTUnwrap(ongoing)
        library.navigationPath = [page]
        let newer = try start()
        let newID = try XCTUnwrap(ongoing?.id)
        let info = ViewerSessionInfo(game: try XCTUnwrap(library.game(id)), session: old, log: library.sessions.log(id))
        XCTAssertEqual(info.otherOngoing?.id, newID, "the viewer knows to ask first")
        library.resumeSession(id, old.id)
        XCTAssertEqual(ongoing?.id, old.id)
        XCTAssertTrue(newer.session.isReadOnly)
    }

    func testGoodAnswersOpenTheirSessionAtThatAnswer() async throws {
        let v = try start()
        await answer(v)
        let first = try XCTUnwrap(v.session.answer?.id)
        v.session.rate(true)
        await answer(v, "second question")
        let s = try XCTUnwrap(ongoing)
        let content = GamePageContent(try XCTUnwrap(library.game(id)), sessions: library.sessions.log(id))
        XCTAssertEqual(content.goodAnswers.map(\.turnID), [first], "the 👍 answers only")
        library.navigationPath = [page]
        library.openAnswer(id, session: s.id, turn: first)
        XCTAssertEqual(library.current?.session.answer?.id, first)
        XCTAssertEqual(library.current?.session.currentRating, true)
    }

    // MARK: Deleting

    func testDeletingAGameDeletesItsSessionsAndUndoBringsThemBack() async throws {
        let v = try start()
        await answer(v)
        library.delete(library.games)
        XCTAssertTrue(library.sessions.logs.isEmpty)
        XCTAssertTrue(storage.loadSessions().isEmpty, "the log is deleted")
        XCTAssertTrue(library.path.isEmpty)
        library.undo(try XCTUnwrap(library.undoBar))
        XCTAssertEqual(library.sessions.ongoing(id)?.turns.count, 1)
        XCTAssertEqual(storage.loadSessions().count, 1, "and saved again")
    }

    // MARK: Files

    func testSessionFilesRoundTripNextToTheIndex() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "sessions-files-\(UUID().uuidString)", directoryHint: .isDirectory)
        defer { try? FileManager.default.removeItem(at: folder) }
        // Whole seconds: the file keeps ISO 8601 dates.
        let t0 = Date(timeIntervalSince1970: 1_800_000_000)
        var log = SessionLog(gameID: "root: law.pdf")
        let s = log.start(books: [LibraryBook(fileName: "root: law.pdf", title: "Law of Root")], at: t0)
        log.record(SessionTurn(asked: t0 + 60, question: "q", answer: battery, rawAssistantText: "{}", books: ["root: law.pdf"]), in: s.id)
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
        XCTAssertTrue(launching.playing.isEmpty)
    }

    func testExportCarriesTheGameAndItsSessions() async throws {
        let v = try start()
        await answer(v)
        let export = GameExport(game: try XCTUnwrap(library.game(id)), sessions: library.sessions.log(id))
        XCTAssertEqual(export.fileName, "Power plant rush.json")
        let decoded = try JSONDecoder.iso8601.decode(GameExport.self, from: export.data())
        XCTAssertEqual(decoded.sessions.ongoing?.turns.first?.answer, battery)
        XCTAssertEqual(decoded.game.id, id)
    }

    // MARK: Labels

    func testDayLabelsAndDetails() {
        let cal = Calendar(identifier: .gregorian)
        let now = cal.date(from: DateComponents(year: 2026, month: 11, day: 28, hour: 22))!
        func session(_ d: DateComponents, addOns: [String] = [], turns: Int = 0) -> GameSession {
            var s = GameSession(started: cal.date(from: d)!, books: [LibraryBook(fileName: "a", title: "A")]
                                + addOns.map { LibraryBook(fileName: $0, title: $0, role: .addOn) })
            s.turns = (0..<turns).map { _ in SessionTurn(question: "q", answer: battery, rawAssistantText: "", books: []) }
            return s
        }
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 28, hour: 20)).dayLabel(now: now, calendar: cal), "Tonight")
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 28, hour: 14)).dayLabel(now: now, calendar: cal), "Today")
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 27, hour: 20)).dayLabel(now: now, calendar: cal), "Yesterday")
        XCTAssertFalse(session(.init(year: 2026, month: 11, day: 24, hour: 20)).dayLabel(now: now, calendar: cal).isEmpty)
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 28, hour: 20), addOns: ["Riverfolk", "Underworld"], turns: 6).detail,
                       "Riverfolk, Underworld · 6 questions")
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 28, hour: 20), turns: 1).detail, "1 question")
        XCTAssertEqual(session(.init(year: 2026, month: 11, day: 28, hour: 20)).detail, "No questions yet")
    }
}

private extension JSONDecoder {
    static var iso8601: JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }
}
