import XCTest
import PDFKit
import AckshuallyCore
@testable import Ackshually

/// Adding several rulebooks (S14) and removing games in `LibraryModel`: the review opens at once, groups arrive
/// from the suggestion (or not, without a server route), nothing is saved until Add, Cancel removes the copies;
/// deleting several games, the confirmation for games with several books, Remove All Games, the only book.
@MainActor
final class AddRulebooksModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private let id = Library.sampleFileName
    private let solar = Library.sampleExpansionFileName

    private func library(_ suggestions: ScriptedSuggestions = ScriptedSuggestions(reply: nil)) -> LibraryModel {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "add-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        let l = LibraryModel(dependencies: .inMemory(library: storage, suggestions: suggestions))
        l.seedSampleSet()
        return l
    }

    private func picked(_ names: String...) throws -> [URL] {
        let dir = FileManager.default.temporaryDirectory.appending(path: "picked-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return try names.map { name in
            let url = try FixtureRulebook.write(to: dir.appending(path: name), pages: FixtureRulebook.expansionPages)
            // Each its own book: the same bytes would be the same one.
            try (Data(contentsOf: url) + Data("\n% \(name)".utf8)).write(to: url)
            return url
        }
    }

    private func game(titled title: String, in l: LibraryModel) throws -> LibraryEntry {
        try XCTUnwrap(l.games.first { $0.title == title })
    }

    private func eventually(_ what: String, timeout: Duration = .seconds(5), file: StaticString = #filePath, line: UInt = #line,
                            _ condition: () -> Bool) async {
        let clock = ContinuousClock(), end = clock.now + timeout
        while clock.now < end {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(10))
        }
        XCTFail("timed out waiting for \(what)", file: file, line: line)
    }

    private func exists(_ fileName: String) -> Bool { FileManager.default.fileExists(atPath: storage.url(for: fileName).path) }

    // MARK: Adding

    func testWithoutSuggestionsEachFileIsItsOwnGameAndOneNewGameOpens() async throws {
        let l = library()
        l.addRulebooks(try picked("tile-garden.pdf"))
        XCTAssertNotNil(l.review, "the sheet opens at once")
        await eventually("unsorted") { l.review?.isSorting == false }
        XCTAssertEqual(l.review?.origin, .unsorted)
        XCTAssertEqual(l.review?.groups.map(\.name), ["Tile garden"])
        XCTAssertEqual(l.games.count, 1, "nothing is saved before Add")
        l.confirmReview()
        XCTAssertNil(l.review)
        XCTAssertEqual(l.games.count, 2)
        XCTAssertTrue(l.path.isEmpty, "not while the sheet is still up")
        l.reviewDismissed()
        XCTAssertEqual(l.path, [.game(id: try game(titled: "Tile garden", in: l).id)])
    }

    /// #31: Cancel discards at once (and a swipe down is allowed) until something is changed in the sheet; then
    /// it asks first, and its button names what goes.
    func testCancelAsksOnlyAfterAnEdit() async throws {
        let l = library()
        l.addRulebooks(try picked("tile-garden.pdf", "spice-desert.pdf"))
        await eventually("unsorted") { l.review?.isSorting == false }
        var content = AddRulebooksContent(batch: try XCTUnwrap(l.review), games: l.games)
        XCTAssertFalse(content.asksBeforeDiscarding, "just picked: nothing to lose")
        l.renameReviewBook("tile-garden.pdf", to: "Tile Garden (2nd edition)")
        content = AddRulebooksContent(batch: try XCTUnwrap(l.review), games: l.games)
        XCTAssertTrue(content.asksBeforeDiscarding)
        XCTAssertEqual(content.discardTitle, "Discard 2 Rulebooks")
    }

    func testSuggestionsGroupTheFilesAndAddSkipsTheFlaggedOnes() async throws {
        let l = library(ScriptedSuggestions(reply: .success([
            .init(fileName: "garden-rules.pdf", target: .new(name: "Tile Garden"), role: .core, title: "Rulebook",
                  reason: "base rules", notARulebook: false),
            .init(fileName: "garden-faq.pdf", target: .new(name: "Tile Garden"), role: .addOn, title: "FAQ",
                  reason: "faq", notARulebook: false),
            .init(fileName: "storms.pdf", target: .existing(id: id), role: .addOn, title: "Storms",
                  reason: "expansion", notARulebook: false),
            .init(fileName: "score.pdf", target: .new(name: "Tile Garden"), role: .addOn, title: "Score Pad",
                  reason: "score sheet", notARulebook: true),
        ]), delay: .milliseconds(50)))
        l.addRulebooks(try picked("garden-rules.pdf", "garden-faq.pdf", "storms.pdf", "score.pdf", "notes.txt"))
        XCTAssertEqual(l.review?.sorting.count, 4, "every PDF starts under Sorting… (not the .txt)")
        await eventually("suggested") { l.review?.origin == .suggested }
        let batch = try XCTUnwrap(l.review)
        XCTAssertEqual(batch.groups.map(\.name), ["Tile Garden", "Power plant rush"])
        XCTAssertEqual(batch.skipped.map(\.fileName), ["score.pdf"])
        XCTAssertEqual(AddRulebooksContent(batch: batch, games: l.games).title, "Add 4 Rulebooks")

        // Move the FAQ to Power Plant Rush by hand, then Add.
        l.moveBook("garden-faq.pdf", toGroup: "game:\(id)")
        l.confirmReview()
        XCTAssertEqual(try game(titled: "Tile Garden", in: l).books.map(\.title), ["Rulebook"])
        XCTAssertEqual(l.game(id)?.books.map(\.title), ["Power plant rush", "Solar Expansion", "Storms", "FAQ"])
        await eventually("the skipped copy is deleted") { !exists("score.pdf") }
        XCTAssertFalse(exists("garden-faq.pdf"), "it has its name in the library now")
        XCTAssertTrue(l.index.fileNames.allSatisfy(exists))
        l.reviewDismissed()
        XCTAssertTrue(l.path.isEmpty, "a new game plus another game's books: back to My Games")
    }

    func testAFailedSuggestionLeavesTheFilesUnsorted() async throws {
        let l = library(ScriptedSuggestions(reply: .failure(.badReply("nope"))))
        l.addRulebooks(try picked("a.pdf", "b.pdf"))
        await eventually("unsorted") { l.review?.origin == .unsorted }
        XCTAssertEqual(l.review?.groups.count, 2)
        XCTAssertEqual(AddRulebooksContent(batch: try XCTUnwrap(l.review), games: l.games).note?.hasPrefix("Sort these yourself"), true)
    }

    func testFromTheGamePageTheFilesGoToThatGame() async throws {
        let l = library()
        l.addRulebooks(try picked("power-plant-rush-storms.pdf"), to: id)
        await eventually("unsorted") { l.review?.isSorting == false }
        let group = try XCTUnwrap(l.review?.groups.first)
        XCTAssertEqual(group.target, .existing(id))
        XCTAssertEqual(group.books.first?.title, "Storms", "the game's name is implied")
        XCTAssertEqual(group.books.first?.role, .addOn)
        l.confirmReview()
        l.reviewDismissed()
        XCTAssertEqual(l.game(id)?.bookCountText, "3 rulebooks")
        XCTAssertTrue(l.path.isEmpty, "nothing new is pushed: back to the game's page, which is still up")
    }

    func testCancelRemovesEveryCopy() async throws {
        let l = library()
        l.addRulebooks(try picked("a.pdf", "b.pdf"))
        XCTAssertTrue(exists("a.pdf") && exists("b.pdf"))
        l.cancelReview()
        XCTAssertNil(l.review)
        await eventually("the copies are deleted") { !exists("a.pdf") && !exists("b.pdf") }
        XCTAssertEqual(l.games.count, 1)
    }

    func testACopyNeverReplacesAnotherBooksFile() throws {
        let l = library()
        l.addRulebooks(try picked(id))
        XCTAssertEqual(l.review?.fileNames, ["power-plant-rush 2.pdf"])
        XCTAssertEqual(PDFDocument(url: storage.url(for: id))?.pageCount, 4, "the sample's file is untouched")
    }

    func testOneNewGameOpensItsPage() async throws {
        let l = library(ScriptedSuggestions(reply: .success([
            .init(fileName: "x.pdf", target: .new(name: "X"), role: .core, title: "X", reason: "", notARulebook: false),
            .init(fileName: "x-faq.pdf", target: .new(name: "X"), role: .addOn, title: "FAQ", reason: "", notARulebook: false),
        ])))
        l.addRulebooks(try picked("x.pdf", "x-faq.pdf"))
        await eventually("suggested") { l.review?.origin == .suggested }
        l.confirmReview()
        l.reviewDismissed()
        XCTAssertEqual(l.path, [.game(id: try game(titled: "X", in: l).id)], "its page, where its add-ons are ticked")
        XCTAssertNil(l.current, "no viewer before a session starts")
    }

    /// #141: a book is named after its bytes. The same PDF added to another game is the same file, which stays until no
    /// game has it.
    func testTheSamePDFInTwoGamesIsOneFile() async throws {
        let l = library()
        let first = try picked("tile-garden.pdf")
        let again = first[0].deletingLastPathComponent().appending(path: "garden again.pdf")
        try FileManager.default.copyItem(at: first[0], to: again)
        let bytes = try Data(contentsOf: again)
        for url in [first[0], again] {
            l.addRulebooks([url])
            await eventually("unsorted") { l.review?.isSorting == false }
            l.confirmReview()
        }
        let games = [try game(titled: "Tile garden", in: l), try game(titled: "Garden again", in: l)]
        let file = BookFile.name(fingerprint: RulebookServer.id(of: bytes))
        XCTAssertEqual(games.map { $0.books.map(\.fileName) }, [[file], [file]])
        XCTAssertFalse(exists("garden again.pdf"))

        l.swipeDelete(games[0])
        XCTAssertTrue(exists(file), "the other game still has it")
        l.swipeDelete(games[1])
        XCTAssertFalse(exists(file))
        l.undo(l.removals[0])
        XCTAssertEqual(try Data(contentsOf: storage.url(for: file)), bytes, "back with either game")
        l.undo(l.removals[0])
        XCTAssertEqual(l.games.count, 3)
        XCTAssertTrue(exists(file))
    }

    /// Deleted, then added again before the delete is final: Undo still brings the first game back.
    func testUndoAfterAddingTheSameBookAgain() async throws {
        let l = library()
        let url = try picked("tile-garden.pdf")
        l.addRulebooks(url)
        await eventually("unsorted") { l.review?.isSorting == false }
        l.confirmReview()
        let game = try game(titled: "Tile garden", in: l)
        l.swipeDelete(game)
        l.addRulebooks(url)
        await eventually("unsorted") { l.review?.isSorting == false }
        l.confirmReview()
        l.undo(try XCTUnwrap(l.removals.first))
        XCTAssertEqual(l.games.filter { $0.title == "Tile garden" }.count, 2)
        await l.purgeRemovals()
        XCTAssertTrue(exists(game.books[0].fileName))
    }

    // MARK: Removing

    /// A game with several books goes at once too (#72); its files wait in the pending-deletion folder (Undo).
    func testDeletingAGameWithSeveralBooksGoesAtOnce() async throws {
        let l = library()
        let game = try XCTUnwrap(l.game(id))
        l.swipeDelete(game)
        XCTAssertNil(l.game(id))
        await eventually("files moved out of the library") { !exists(id) && !exists(solar) }
    }

    func testEditDeleteSeveralAndRemoveAll() throws {
        let index = LibraryIndex(entries: AddRulebooksFixtures.games + [LibraryEntry(fileName: "c.pdf", title: "C", added: .now, lastOpened: .now)])
        storage = InMemoryLibraryStorage(index: index)
        let m = LibraryModel(dependencies: .inMemory(library: storage))
        let one = try XCTUnwrap(m.game("c.pdf"))
        m.swipeDelete(one)
        XCTAssertNil(m.game("c.pdf"))
        m.delete(m.games)
        XCTAssertTrue(m.games.isEmpty)
        XCTAssertTrue(storage.loadIndex().isEmpty, "saved")

        let n = library()
        n.navigationPath = [.game(id: id)]
        n.removeAllGames()
        XCTAssertTrue(n.games.isEmpty)
        XCTAssertTrue(n.path.isEmpty)
    }

    func testRemovingTheOnlyBookDeletesTheGame() throws {
        storage = InMemoryLibraryStorage(index: LibraryIndex(entries: AddRulebooksFixtures.games))
        let m = LibraryModel(dependencies: .inMemory(library: storage))
        let game = try XCTUnwrap(m.game("tile-garden.pdf"))
        let content = GamePageContent(game, sessions: m.sessions.log(game.id))
        XCTAssertEqual(content.core.first?.isOnlyBook, true)
        m.removeBook("tile-garden.pdf", from: "tile-garden.pdf")
        XCTAssertNotNil(m.game("tile-garden.pdf"), "Remove alone doesn't delete the game: the page asks first")
        m.deleteGame("tile-garden.pdf")
        XCTAssertNil(m.game("tile-garden.pdf"))
    }
}
