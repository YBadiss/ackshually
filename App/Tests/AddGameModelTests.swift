import XCTest
import AckshuallyCore
@testable import Ackshually

/// Add a Game (S14): the search, and a rulebook found going into the library without a review. Scripted finder, no network.
@MainActor
final class AddGameModelTests: XCTestCase {
    private func waitFor(_ what: String, file: StaticString = #filePath, line: UInt = #line, _ condition: () -> Bool) async {
        let clock = ContinuousClock(), end = clock.now + .seconds(5)
        while clock.now < end {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(10))
        }
        XCTFail("timed out waiting for \(what)", file: file, line: line)
    }

    private func error(_ status: Int, code: String = "x") -> ClaudeAPIError {
        ClaudeAPIError(status: status, body: #"{"type":"error","error":{"type":"t","message":"m","code":"\#(code)"}}"#)
    }

    // MARK: The search

    func testResultsAreInTheSearchsOrder() async {
        let finder = ScriptedFinder(AddGameFixtures.found.reversed())
        let m = AddGameModel(finder: finder, language: "fr")
        XCTAssertFalse(m.canSearch, "no name yet")
        m.start()
        XCTAssertEqual(m.search, .notYet)
        m.name = "  tile   garden "
        m.start()
        XCTAssertEqual(m.search, .running)
        await waitFor("the results") { m.search == .done }
        XCTAssertEqual(m.found.map(\.rank), [0, 1, 3])
        XCTAssertEqual(finder.searches, ["Tile garden fr"], "in the player's language")
        XCTAssertNil(m.error)
    }

    func testWhyASearchFailed() async {
        var messages: Set<String> = []
        for failure in [error(429, code: "daily_limit"), error(502, code: "search_failed")] {
            let m = AddGameFixtures.searched(ScriptedFinder([], failure: failure))
            await waitFor("the failure") { m.search == .done }
            messages.insert(m.error ?? "")
        }
        XCTAssertEqual(messages.count, 2)
        XCTAssertFalse(messages.contains(""))
    }

    // MARK: Into the library

    private var storage: InMemoryLibraryStorage!
    private let pdf = try! Data(contentsOf: Fixtures.rulebookURL)
    private var book: FoundRulebook {
        FoundRulebook(id: RulebookServer.id(of: pdf), title: "Tile Garden: Ponds", site: "example.com", pages: 2, language: nil, rank: 0)
    }

    private func library(games: [LibraryEntry] = [], _ finder: ScriptedFinder) -> LibraryModel {
        storage = InMemoryLibraryStorage(index: LibraryIndex(entries: games), folder: FileManager.default.temporaryDirectory
            .appending(path: "add-game-\(UUID().uuidString)", directoryHint: .isDirectory))
        for file in games.flatMap({ $0.books.map(\.fileName) }) { _ = storage.store(pdf, as: file) }
        return LibraryModel(dependencies: .inMemory(library: storage, finder: finder))
    }

    /// Searches for `name` and adds the first result; the sheet is gone at the end.
    private func add(_ name: String, to gameID: String? = nil, in l: LibraryModel) async throws {
        l.addGame(to: gameID)
        let m = try XCTUnwrap(l.adding)
        if gameID == nil { m.name = name } else { XCTAssertEqual(m.name, name, "the game's name is filled in") }
        m.start()
        await waitFor("the results") { !m.found.isEmpty }
        m.add(m.found[0])
        XCTAssertTrue(m.isAdding)
        await waitFor("the book") { l.adding == nil }
        l.addGameDismissed()
    }

    func testAFoundBookIsANewGame() async throws {
        let l = library(ScriptedFinder([book], pdf: pdf, language: "en"))
        try await add("tile garden", in: l)
        let game = try XCTUnwrap(l.games.first)
        XCTAssertEqual(game.title, "Tile garden")
        XCTAssertEqual(game.books, [LibraryBook(fileName: BookFile.name(fingerprint: book.id), title: "Tile Garden: Ponds", role: .core, language: "en")])
        XCTAssertTrue(storage.hasFile(game.books[0].fileName))
        XCTAssertNil(l.review, "no review")
        XCTAssertEqual(l.navigationPath, [.game(game.id)], "its page opens")
    }

    func testAFoundBookJoinsItsGame() async throws {
        let base = LibraryEntry(fileName: "tile-garden.pdf", title: "Tile Garden", added: .now, lastOpened: .now)
        for fromItsPage in [false, true] {
            let l = library(games: [base], ScriptedFinder([book], pdf: pdf))
            try await add(fromItsPage ? "Tile Garden" : "tile-garden", to: fromItsPage ? base.id : nil, in: l)
            XCTAssertEqual(l.games.count, 1)
            XCTAssertEqual(l.games[0].books.map(\.title), ["Tile Garden", "Ponds"])
            XCTAssertEqual(l.games[0].books[1].role, .addOn)
            await waitFor("its books joined") { l.opening == nil }
            XCTAssertEqual(l.navigationPath, [.game(base.id)])
            // Again: it's there already.
            try await add(fromItsPage ? "Tile Garden" : "tile-garden", to: fromItsPage ? base.id : nil, in: l)
            XCTAssertEqual(l.games[0].books.count, 2)
        }
    }

    func testABookThatCantBeAddedSaysSo() async throws {
        for finder in [ScriptedFinder([book], takeFailure: URLError(.notConnectedToInternet)), ScriptedFinder([book], pdf: Data("no".utf8))] {
            let l = library(finder)
            l.addGame()
            let m = try XCTUnwrap(l.adding)
            m.name = "Azul"
            m.start()
            await waitFor("the results") { m.search == .done }
            m.path = [m.found[0]]
            m.add(m.found[0])
            await waitFor("the error") { m.error != nil }
            XCTAssertFalse(m.isAdding)
            XCTAssertTrue(l.games.isEmpty)
            XCTAssertNotNil(l.adding, "still there to try again")
        }
    }

    func testAResultTheServerForgotIsSearchedAgain() async throws {
        let finder = ScriptedFinder([book], takeFailure: error(404, code: "search_again"))
        let m = AddGameFixtures.searched(finder)
        await waitFor("the results") { m.search == .done }
        m.path = [m.found[0]]
        m.add(m.found[0])
        await waitFor("the second search") { finder.searches.count == 2 && m.search == .done }
        XCTAssertTrue(m.path.isEmpty, "back to the results")
        XCTAssertFalse(m.isAdding)
    }

    func testPickedFilesGoToTheReviewOnceTheSheetIsGone() async throws {
        let base = LibraryEntry(fileName: "tile-garden.pdf", title: "Tile Garden", added: .now, lastOpened: .now)
        let l = library(games: [base], ScriptedFinder())
        l.addGame(to: base.id)
        l.addInstead(files: [Fixtures.rulebookURL])
        XCTAssertNil(l.adding)
        XCTAssertNil(l.review, "one sheet at a time")
        l.addGameDismissed()
        XCTAssertEqual(l.review?.preferredGameID, base.id)
        l.addGame()
        XCTAssertNil(l.adding, "not over the review")
    }
}
