import XCTest
import AckshuallyCore
@testable import Ackshually

/// My Games' viewers (S1): a game opened again has its last answer on screen; the last few games keep their viewer;
/// deleting or re-importing a game drops it.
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
            return .game(name)
        }
        storage.save(index)
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        return routes
    }

    /// A tap on the game (one book: it opens at once).
    private func open(_ route: GameRoute) -> ViewerModel? {
        library.navigationPath = [route]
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

    func testATapOpensTheGameReadyToAsk() throws {
        let game = try addGames(1)[0]
        let v = try XCTUnwrap(open(game))
        XCTAssertEqual(library.path, [game])
        XCTAssertNil(v.session.answer)
        XCTAssertTrue(library.sessions.log("game-1.pdf").isEmpty, "opening a game saves nothing")
        XCTAssertEqual(v.mode, .talk, "the first time")
    }

    /// One button between Talk and Rules, on the same page: Back always leaves the game.
    func testAGameOpensInTheModeUsedLast() throws {
        let games = try addGames(2)
        let v = try XCTUnwrap(open(games[0]))
        library.switchMode(v)
        XCTAssertEqual(v.mode, .rules)
        XCTAssertEqual(library.path, [games[0]], "nothing to go back through")
        back()
        XCTAssertEqual(try XCTUnwrap(open(games[1])).mode, .rules, "another game")
        library.switchMode(try XCTUnwrap(library.current))
        back()
        XCTAssertEqual(try XCTUnwrap(open(games[0])).mode, .talk, "one still open, too")
    }

    func testAQuestionStillBeingAnsweredIsThereWhenTheGameIsOpenedAgain() throws {
        let games = try addGames(2)
        let a = try XCTUnwrap(open(games[0]))
        a.session.ask("q")
        back()
        XCTAssertNil(library.current)
        XCTAssertFalse(try XCTUnwrap(open(games[1])) === a, "each game has its own viewer")
        back()
        XCTAssertTrue(open(games[0]) === a, "another game in between keeps it too")
        XCTAssertTrue(a.session.isBusy)
        XCTAssertEqual(library.games.first?.id, "game-1.pdf", "opening bumps the game to the top")
    }

    func testOnlyTheLastFewGamesKeepTheirViewer() throws {
        let games = try addGames(LibraryModel.viewerLimit + 1)
        let first = try XCTUnwrap(open(games[0]))
        for g in games.dropFirst() { back(); _ = open(g) }
        XCTAssertEqual(library.viewers.count, LibraryModel.viewerLimit)
        XCTAssertNil(library.viewer(for: games[0]))
        back()
        XCTAssertFalse(open(games[0]) === first)
    }

    func testDeletingAGameDropsItsViewerAndSessions() throws {
        let games = try addGames(1)
        _ = open(games[0])
        library.delete(library.games)
        XCTAssertTrue(library.viewers.isEmpty)
        XCTAssertTrue(library.path.isEmpty, "the deleted game leaves the stack")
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
        let first = try XCTUnwrap(open(.game(name)))
        back()
        library.addSample()
        XCTAssertEqual(library.path, [.game(name)], "back on the game")
                XCTAssertFalse(open(.game(name)) === first)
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

    func testTrySampleAddsTheGameAndOpensIt() throws {
        library.addSample()
        let name = try storage.sampleRulebook().lastPathComponent
        XCTAssertEqual(library.path, [.game(name)], "opens the new game right away")
        XCTAssertNotNil(library.current)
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
