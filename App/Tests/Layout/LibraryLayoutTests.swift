import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// My Games (S1) hosted in-process: the undo bar after a delete.
@MainActor
final class LibraryLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func screen(_ library: LibraryModel, size: CGSize = CGSize(width: 375, height: 812),
                        typeSize: DynamicTypeSize = .large) async -> HostedView {
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true) {
            LibraryScreen(library: library, voice: AskController())
        }
        host = h
        await h.settle()
        return h
    }

    /// #70 (owner): My Games is a plain list. Settings and ＋ only (no Select), an inline title (it adds nothing at
    /// the top of the home screen; it stays the game page's back label), no Playing section even with a session on.
    func testMyGamesIsAPlainList() async throws {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "my-games-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage))
        library.seedSample()
        let id = Library.sampleFileName
        library.navigationPath = [.game(id: id)]
        library.startSession(id)
        library.navigationPath = []
        XCTAssertNotNil(library.sessions.ongoing(id), "a session is on")

        let h = await screen(library)
        let settings = try XCTUnwrap(h.frame("settings"))
        XCTAssertLessThan(settings.midX, h.window.bounds.midX)
        XCTAssertNotNil(h.frame("addRulebook"))
        XCTAssertNil(h.element("selectGames"), "no Select")
        XCTAssertNil(h.frame("playing-\(id)"), "no Playing section")
        XCTAssertNotNil(h.frame("game-\(id)"))
        let title = try XCTUnwrap(h.elements.first { $0.label == "My Games" }, "the title")
        XCTAssertEqual(title.frame.midY, settings.midY, accuracy: 12, "inline, in the bar with Settings (not a large title under it)")
    }

    /// The game page (#29): removing an add-on doesn't ask; "Removed Solar Expansion · Undo" shows at the bottom
    /// of the page, and Undo puts the book back.
    func testRemovingABookOnTheGamePageOffersUndo() async throws {
        let library = GamePageFixtures.library()
        let id = GamePageFixtures.sampleID
        library.removeBook(Library.sampleExpansionFileName, from: id)
        let h = HostedView(size: CGSize(width: 375, height: 812), safeArea: true) {
            NavigationStack { GamePageScreen(gameID: id) }.environment(library)
        }
        host = h
        await h.settle()
        XCTAssertNotNil(h.frame("undoBar"))
        XCTAssertTrue(h.elements.contains { $0.label == "Removed Solar Expansion" })
        library.undo(try XCTUnwrap(library.undoBar))
        await h.settle()
        XCTAssertNil(h.frame("undoBar"))
        XCTAssertNotNil(library.game(id)?.book(Library.sampleExpansionFileName))
    }

    /// #72: deleting the last game (a full swipe deletes at once) still offers Undo over the empty state.
    func testUndoBarShowsOverTheEmptyState() async throws {
        let library = LibraryFixtures.model(games: [LibraryFixtures.games[0]])
        let h = await screen(library)
        XCTAssertNotNil(h.frame("game-\(LibraryFixtures.games[0].id)"), "the list first, as on the device")
        library.swipeDelete(library.games[0])
        await h.settle()
        XCTAssertTrue(library.games.isEmpty)
        XCTAssertTrue(h.elements.contains { $0.label == "No Games Yet" })
        XCTAssertNotNil(h.frame("undoBar"), "Undo is offered after the last game goes")
    }

    /// After a delete, "Deleted <game> · Undo" sits at the bottom, inside the screen, with a 44 pt Undo; Undo
    /// brings the game back and the bar goes (#28).
    func testUndoBarAfterADelete() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let library = LibraryFixtures.model()
            let game = library.games[0]
            library.delete([game])
            let h = await screen(library, typeSize: typeSize)
            let bar = try XCTUnwrap(h.frame("undoBar"), "no undo bar (\(typeSize))")
            XCTAssertTrue(h.elements.contains { $0.label == "Deleted \(game.title)" }, "\(typeSize)")
            XCTAssertTrue(h.window.bounds.contains(bar), "bar \(bar) inside the screen (\(typeSize))")
            XCTAssertGreaterThan(bar.midY, h.window.bounds.midY, "at the bottom (\(typeSize))")
            let undo = try XCTUnwrap(h.frame("undoDelete"))
            XCTAssertGreaterThanOrEqual(undo.height, 44, "\(typeSize)")
            XCTAssertGreaterThanOrEqual(undo.width, 44, "\(typeSize)")

            library.undo(try XCTUnwrap(library.undoBar))
            await h.settle()
            XCTAssertNil(h.frame("undoBar"))
            XCTAssertEqual(library.games.first, game)
            h.close()
        }
    }

    /// Paste a Link / Search the Web: "Downloading from ledergames.com…" sits at the bottom, inside the screen, with a
    /// 44 pt Cancel, on My Games and over a game's page (the presenter wraps the whole stack); Cancel takes it away.
    func testDownloadBarAtTheBottomWithCancel() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let library = LibraryFixtures.model(downloads: ScriptedDownloader(delay: .seconds(60)))
            library.links.add(link: "https://www.ledergames.com/rules.pdf", gameID: nil)
            let h = await screen(library, typeSize: typeSize)
            let bar = try XCTUnwrap(h.frame("downloadBar"), "no download bar (\(typeSize))")
            XCTAssertTrue(h.elements.contains { $0.label.contains("ledergames.com") }, "the site (\(typeSize))")
            XCTAssertTrue(h.window.bounds.contains(bar), "bar \(bar) inside the screen (\(typeSize))")
            XCTAssertGreaterThan(bar.midY, h.window.bounds.midY, "at the bottom (\(typeSize))")
            let cancel = try XCTUnwrap(h.frame("cancelDownload"))
            XCTAssertGreaterThanOrEqual(cancel.height, 44, "\(typeSize)")
            XCTAssertGreaterThanOrEqual(cancel.width, 44, "\(typeSize)")

            library.navigationPath = [.game(id: library.games[0].id)]
            await h.settle()
            XCTAssertNotNil(h.frame("downloadBar"), "still there over the game page (\(typeSize))")

            library.links.cancelDownload()
            await h.settle()
            XCTAssertNil(h.frame("downloadBar"))
            h.close()
        }
    }

    /// A new account: Chess, "On the house", and "Add Your First Game" under it, until there is a game of their own.
    func testANewAccountHasChessAndAPlaceForTheirOwn() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let h = await screen(LibraryFixtures.newAccount(), typeSize: typeSize)
            let chess = try XCTUnwrap(h.frame("game-\(StarterGame.id)")), add = try XCTUnwrap(h.frame("addFirstGame"))
            XCTAssertLessThan(chess.maxY, add.midY, "under Chess (\(typeSize))")
            XCTAssertGreaterThanOrEqual(add.height, 44)
            XCTAssertTrue(h.elements.contains { $0.label.contains("On the house") })
            h.close()
        }
        let both = await screen(LibraryFixtures.model(games: [LibraryFixtures.chess, LibraryFixtures.games[1]]))
        XCTAssertNil(both.frame("addFirstGame"), "gone with their first game")
    }

    /// The empty state offers Search the Web under Add a Rulebook, both on screen on a small phone.
    func testEmptyStateOffersSearchTheWeb() async throws {
        let library = LibraryFixtures.model(games: [])
        let h = await screen(library, size: CGSize(width: 375, height: 667))
        for id in ["emptyAddRulebook", "emptySearchWeb"] {
            let f = try XCTUnwrap(h.frame(id), id)
            XCTAssertTrue(h.window.bounds.contains(f), "\(id) \(f) on screen")
        }
        let add = try XCTUnwrap(h.frame("emptyAddRulebook")), search = try XCTUnwrap(h.frame("emptySearchWeb"))
        XCTAssertLessThan(add.maxY, search.minY + 1, "Add a Rulebook first")
    }
}
