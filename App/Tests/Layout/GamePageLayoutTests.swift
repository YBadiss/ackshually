import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// The game page (S13) and My Games' Playing section (S1), hosted at the owner's iPhone 13 mini size: the hero for
/// an ongoing session, the row of covers and Start, past sessions; the largest text size, landscape and iPad.
@MainActor
final class GamePageLayoutTests: XCTestCase {
    private static let mini = CGSize(width: 375, height: 812)
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(typeSize: DynamicTypeSize = .large, dark: Bool = false,
                        @ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: Self.mini, typeSize: typeSize, dark: dark, safeArea: true, content)
        host = h
        await h.settle()
        return h
    }

    private func hosted(size: CGSize, typeSize: DynamicTypeSize = .large, sizeClass: UIUserInterfaceSizeClass? = nil,
                        @ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true, sizeClass: sizeClass, content)
        host = h
        await h.settle()
        return h
    }

    /// #71: an ongoing session is the hero on top (its two lines, Continue and End side by side), above New Session.
    func testOngoingSessionIsTheHeroAboveTheBooks() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.ongoing) }
        let hero = try XCTUnwrap(h.element("sessionHero"))
        XCTAssertTrue(hero.label.contains("Started tonight · 6 questions"), hero.label)
        XCTAssertTrue(hero.label.contains("With Solar Expansion and FAQ and Errata (2024)"), hero.label)
        let pile = try XCTUnwrap(h.frame("sessionPile"))
        let cont = try XCTUnwrap(h.frame("continueSession")), end = try XCTUnwrap(h.frame("endSession"))
        XCTAssertLessThan(pile.maxY, hero.frame.maxY, "the pile is above the lines")
        XCTAssertGreaterThan(cont.minY, hero.frame.maxY - 1, "Continue under the lines")
        XCTAssertEqual(cont.midY, end.midY, accuracy: 1, "Continue and End side by side")
        XCTAssertLessThan(cont.maxX, end.minX)
        let firstBook = try XCTUnwrap(h.frame("book-\(GamePageFixtures.sampleID)"))
        XCTAssertGreaterThan(firstBook.minY, cont.maxY, "New Session comes after the hero")
        XCTAssertNotNil(h.frame("startSession"), "a new session can still be started")
        XCTAssertNil(h.frame("moreBooks"), "three books: all in the pile")
    }

    func testNoSessionYetShowsTheCoversAndStart() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.fresh) }
        XCTAssertNil(h.frame("sessionHero"))
        XCTAssertNil(h.frame("continueSession"))
        XCTAssertNil(h.frame("endSession"))
        XCTAssertFalse(h.elements.contains { $0.identifier.hasPrefix("pastSession-") || $0.identifier.hasPrefix("goodAnswer-") })
        let core = try XCTUnwrap(h.element("book-\(GamePageFixtures.sampleID)"))
        XCTAssertEqual(core.value, "Always in play")
        XCTAssertTrue(core.label.contains("Core"), core.label)
        XCTAssertFalse(core.traits.contains(.button), "a core book can't be tapped")
        XCTAssertEqual(h.element("book-\(Library.sampleExpansionFileName)")?.value, "Playing with")
        XCTAssertEqual(h.element("book-storms.pdf")?.value, "Not tonight")
        XCTAssertFalse(h.element("book-storms.pdf")?.label.contains("Core") ?? true)
        let start = try XCTUnwrap(h.element("startSession"))
        XCTAssertTrue(start.label.contains("Start Session · 3 books"), start.label)
        let firstBook = try XCTUnwrap(h.frame("book-\(GamePageFixtures.sampleID)"))
        XCTAssertGreaterThan(start.frame.minY, firstBook.maxY - 1, "Start Session under the covers")
        XCTAssertNotNil(h.frame("addBook"), "＋ Add ends the row")
    }

    /// Every cover in the row is the same size, the ＋ Add tile too, in one sideways row in the books' order.
    func testCoversAreOneRowOfTheSameSize() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.fresh) }
        let ids = GamePageFixtures.fresh.books.map { "book-\($0.fileName)" } + ["addBook"]
        let frames = try ids.map { try XCTUnwrap(h.frame($0), $0) }
        for (a, b) in zip(frames, frames.dropFirst()) {
            XCTAssertEqual(a.width, b.width, accuracy: 0.5, "same width")
            XCTAssertEqual(a.minY, b.minY, accuracy: 0.5, "one row")
            XCTAssertLessThan(a.maxX, b.minX, "in order")
        }
    }

    func testPastSessionsFollowStart() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.oneBook) }
        let past = try XCTUnwrap(h.element("pastSession-\(GamePageFixtures.pastSessions[1].id)"))
        XCTAssertTrue(past.label.contains("14 Nov"), past.label)
        let start = try XCTUnwrap(h.element("startSession"))
        XCTAssertGreaterThan(past.frame.minY, start.frame.maxY)
        XCTAssertEqual(start.label, "Start Session", "one book: no count")
        XCTAssertNil(h.frame("continueSession"))
    }

    func testOpeningShowsProgressOnStart() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.opening) }
        let start = try XCTUnwrap(h.element("startSession"))
        XCTAssertTrue(start.traits.contains(.notEnabled), "can't be tapped while the books are joined")
        XCTAssertEqual(start.value, "Opening the rulebooks")
    }

    /// Six books in the session: four covers and "+2" on the top one.
    func testPileShowsFourCoversAndTheRestAsATag() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.manyBooks) }
        let tag = try XCTUnwrap(h.element("moreBooks"))
        XCTAssertEqual(tag.label, "2 more books")
        let pile = try XCTUnwrap(h.frame("sessionPile"))
        XCTAssertTrue(pile.insetBy(dx: -1, dy: -1).contains(tag.frame), "the tag sits on the pile: \(tag.frame) \(pile)")
        XCTAssertTrue(try XCTUnwrap(h.element("sessionHero")).label.contains("With Solar Expansion, Storms and 2 more"))
    }

    /// At the largest text size the hero, its buttons and Start stay inside the 13 mini's width, light and dark.
    func testLargestTextFitsTheMini() async throws {
        for dark in [false, true] {
            let h = await hosted(typeSize: .accessibility5, dark: dark) { GamePageFixtures.page(GamePageFixtures.ongoing) }
            XCTAssertNotNil(h.frame("continueSession"))
            for id in ["sessionHero", "sessionPile", "continueSession", "endSession", "startSession"] {
                let f = try XCTUnwrap(h.frame(id), id)
                XCTAssertLessThanOrEqual(f.maxX, Self.mini.width + 0.5, "\(id) runs off screen")
                XCTAssertGreaterThanOrEqual(f.minX, -0.5, id)
            }
            let core = try XCTUnwrap(h.element("book-\(GamePageFixtures.sampleID)"))
            XCTAssertLessThanOrEqual(core.frame.width, Self.mini.width * 0.5, "covers stay a fraction of the row")
        }
    }

    /// Landscape on a phone: the pile beside the lines and buttons, so the hero isn't taller than the screen.
    func testLandscapePutsThePileBesideTheText() async throws {
        let h = await hosted(size: CGSize(width: 812, height: 375)) {
            GamePageFixtures.page(GamePageFixtures.ongoing).environment(\.verticalSizeClass, .compact)
        }
        let pile = try XCTUnwrap(h.frame("sessionPile")), hero = try XCTUnwrap(h.frame("sessionHero"))
        XCTAssertLessThan(pile.maxX, hero.minX + 1, "side by side")
        XCTAssertLessThan(try XCTUnwrap(h.frame("continueSession")).maxY, 375, "Continue is on screen")
    }

    /// iPad: the content keeps a readable width, centred.
    func testIPadKeepsAReadableWidth() async throws {
        let size = CGSize(width: 1024, height: 1366)
        let h = await hosted(size: size, sizeClass: .regular) { GamePageFixtures.page(GamePageFixtures.ongoing) }
        let start = try XCTUnwrap(h.frame("startSession"))
        XCTAssertLessThanOrEqual(start.width, Theme.warm.layout.pageMaxWidth)
        XCTAssertEqual(start.midX, size.width / 2, accuracy: 1)
    }

    // MARK: My Games (S1)

    func testPlayingSectionSitsAboveTheGames() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(typeSize: typeSize) {
                NavigationStack {
                    GameList(games: LibraryFixtures.games, playing: LibraryFixtures.playing, covers: [:], selection: .constant([]),
                             loadCover: { _, _, _ in }, onDelete: { _ in })
                }
            }
            let playing = try XCTUnwrap(h.element("playing-power-plant-rush.pdf"), "\(typeSize)")
            XCTAssertTrue(playing.label.contains("Tonight · 6 questions"), playing.label)
            XCTAssertLessThanOrEqual(playing.frame.maxX, Self.mini.width + 0.5)
            if let game = h.frame("game-tile-garden.pdf") {
                XCTAssertGreaterThan(game.minY, playing.frame.maxY, "the games come after Playing (\(typeSize))")
            }
        }
    }

    func testPlayingSectionIsHiddenWhileSelecting() async throws {
        let h = await hosted {
            NavigationStack {
                GameList(games: LibraryFixtures.games, playing: LibraryFixtures.playing, covers: [:], selection: .constant([]),
                         loadCover: { _, _, _ in }, onDelete: { _ in })
                    .environment(\.editMode, .constant(.active))
            }
        }
        XCTAssertNil(h.frame("playing-power-plant-rush.pdf"))
        XCTAssertNotNil(h.frame("game-tile-garden.pdf"))
    }
}
