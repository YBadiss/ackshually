import XCTest
import AckshuallyCore
@testable import Ackshually

/// My Games' viewers (S1, S12): going back and continuing a session keeps its answer on screen; the last few sessions
/// keep their viewer; deleting or re-importing a game drops it.
@MainActor
final class LibraryModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var library: LibraryModel!

    override func setUp() async throws {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "library-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
    }

    /// Adds `n` games (copies of the sample) without opening them.
    private func addGames(_ n: Int) throws -> [GameRoute] {
        let sample = try storage.sampleRulebook()
        var index = storage.loadIndex()
        let routes = try (1...n).map { i -> GameRoute in
            let name = "game-\(i).pdf"
            try FileManager.default.copyItem(at: sample, to: storage.url(for: name))
            index.record(fileName: name, title: "Game \(i)")
            return .game(id: name)
        }
        storage.save(index)
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        return routes
    }

    /// The game's page → Start Session (one book: its viewer opens at once).
    private func start(_ route: GameRoute) -> ViewerModel? {
        guard let id = route.gameID else { return nil }
        library.navigationPath = [route]
        library.startSession(id)
        return library.current
    }

    /// The game's page → Continue.
    private func resume(_ route: GameRoute) -> ViewerModel? {
        guard let id = route.gameID, let s = library.sessions.ongoing(id) else { return nil }
        library.open(id, s.id)
        return library.current
    }

    private func back() { library.navigationPath = [] }

    func testLaunchLoadsTheIndexInTheBackground() async throws {
        _ = try addGames(2)
        let launching = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()), loadIndex: false)
        XCTAssertFalse(launching.isLoaded)
        XCTAssertTrue(launching.games.isEmpty)
        await launching.load()
        XCTAssertTrue(launching.isLoaded)
        XCTAssertEqual(launching.games.count, 2)
    }

    func testContinuingASessionKeepsItsViewer() throws {
        let games = try addGames(2)
        let a = try XCTUnwrap(start(games[0]))
        a.present(LiveAnswer(question: "q", answer: battery), phase: .done)
        back()
        XCTAssertNil(library.current)
        XCTAssertTrue(resume(games[0]) === a, "back + Continue resumes its answer")
        XCTAssertNotNil(a.session.answer)
        back()
        let b = try XCTUnwrap(start(games[1]))
        XCTAssertFalse(b === a, "each session has its own viewer")
        XCTAssertNil(b.session.answer)
        back()
        XCTAssertTrue(resume(games[0]) === a, "another game in between keeps it too")
        XCTAssertEqual(library.games.first?.id, "game-1.pdf", "opening bumps the game to the top")
    }

    func testOnlyTheLastFewSessionsKeepTheirViewer() throws {
        let games = try addGames(LibraryModel.viewerLimit + 1)
        let first = try XCTUnwrap(start(games[0]))
        for g in games.dropFirst() { back(); _ = start(g) }
        XCTAssertEqual(library.viewers.count, LibraryModel.viewerLimit)
        let session = try XCTUnwrap(library.sessions.ongoing("game-1.pdf"))
        XCTAssertNil(library.viewer(for: .session(gameID: "game-1.pdf", id: session.id)))
        back()
        XCTAssertFalse(resume(games[0]) === first, "the oldest one reopens from its saved session")
    }

    func testDeletingAGameDropsItsViewerAndSessions() throws {
        let games = try addGames(1)
        _ = start(games[0])
        library.delete(library.games)
        XCTAssertTrue(library.viewers.isEmpty)
        XCTAssertTrue(library.path.isEmpty, "the deleted game's page and viewer leave the stack")
        XCTAssertTrue(library.sessions.logs.isEmpty)
        XCTAssertTrue(library.games.isEmpty)
    }

    /// A full swipe on a game with several books still asks first (#25: every game allows a full swipe now);
    /// the confirmation's button names the action.
    /// #72: a full swipe deletes at once, like Mail and Notes, even a game with several rulebooks (it used to ask,
    /// leaving the row half-swiped behind the question); it's undoable (bar, shake).
    func testFullSwipeDeletesAtOnceAndUndoBringsItBack() {
        let library = LibraryFixtures.model()
        let woodland = library.games.first { $0.books.count > 1 }!
        let undo = UndoManager()
        undo.groupsByEvent = false
        undo.beginUndoGrouping()
        library.swipeDelete(woodland, undoManager: undo)
        undo.endUndoGrouping()
        XCTAssertNil(library.game(woodland.id), "gone at once, no question")
        XCTAssertEqual(library.undoBar?.message, "Deleted Woodland Court")
        undo.undo()
        XCTAssertEqual(library.game(woodland.id), woodland)
    }

    func testReimportReplacesTheViewer() throws {
        library.addSample()
        let name = try storage.sampleRulebook().lastPathComponent
        let first = try XCTUnwrap(start(.game(id: name)))
        back()
        library.addSample()
        XCTAssertEqual(library.path, [.game(id: name)], "back on the game's page")
        XCTAssertTrue(library.viewers.isEmpty, "a re-import reloads the file")
        XCTAssertFalse(resume(.game(id: name)) === first)
        XCTAssertEqual(library.games.count, 1)
    }

    func testUnreadableFileShowsAnErrorAndStaysOnTheList() throws {
        let url = storage.url(for: "broken.pdf")
        try Data("not a pdf".utf8).write(to: url)
        library.openTransient(url)
        XCTAssertEqual(library.error, "Couldn't open broken.pdf as a PDF.")
        XCTAssertTrue(library.path.isEmpty)
    }

    // MARK: Adding, deleting, relaunching (were LibraryUITests)

    /// A fresh model over the same storage: what the next launch reads.
    private func relaunch() -> LibraryModel {
        LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
    }

    func testTrySampleAddsTheGameAndOpensItsPage() throws {
        library.addSample()
        let name = try storage.sampleRulebook().lastPathComponent
        XCTAssertEqual(library.path, [.game(id: name)], "opens the new game's page right away")
        XCTAssertNil(library.current, "no viewer before a session starts")
        XCTAssertEqual(library.games.map(\.id), [name], "and it is in the list behind it")
        XCTAssertEqual(library.games.first?.title, "Power plant rush")
    }

    func testRelaunchOpensOnTheListWithTheGame() {
        library.addSample()
        let next = relaunch()
        XCTAssertTrue(next.path.isEmpty, "the app opens on the list, not the last rulebook")
        XCTAssertEqual(next.games.count, 1)
    }

    func testDeletedGameIsGoneAfterRelaunch() {
        library.addSample()
        back()
        library.delete(library.games)
        XCTAssertTrue(relaunch().games.isEmpty)
    }

    func testLaunchArgumentDocumentDoesNotJoinTheList() throws {
        library.openSampleTransient()
        XCTAssertEqual(library.path, [.file(try storage.sampleRulebook())])
        XCTAssertTrue(library.games.isEmpty, "-sample is not added to My Games")
    }
}
