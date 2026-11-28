import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// The game page (S13) and My Games' Playing section (S1), hosted at the owner's iPhone 13 mini size: which sections
/// show for an ongoing session, none yet, and past sessions; every row inside the screen at the largest text size.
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

    func testOngoingSessionShowsContinueAndEndAboveTheBooks() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.ongoing) }
        let cont = try XCTUnwrap(h.element("continueSession"))
        XCTAssertTrue(cont.label.contains("Tonight"), cont.label)
        XCTAssertTrue(cont.label.contains("6 questions"), cont.label)
        let end = try XCTUnwrap(h.frame("endSession"))
        let firstBook = try XCTUnwrap(h.frame("book-\(GamePageFixtures.sampleID)"))
        XCTAssertLessThan(cont.frame.maxY, end.minY + 1)
        XCTAssertLessThan(end.maxY, firstBook.minY, "Continue and End Session come first")
        XCTAssertNotNil(h.frame("startSession"), "a new session can still be started")
    }

    func testNoSessionYetShowsOnlyTheBooksAndStart() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.fresh) }
        XCTAssertNil(h.frame("continueSession"))
        XCTAssertNil(h.frame("endSession"))
        XCTAssertFalse(h.elements.contains { $0.identifier.hasPrefix("pastSession-") || $0.identifier.hasPrefix("goodAnswer-") })
        XCTAssertEqual(h.element("book-\(GamePageFixtures.sampleID)")?.value, "Always in play")
        XCTAssertEqual(h.element("book-\(Library.sampleExpansionFileName)")?.value, "Playing with")
        XCTAssertEqual(h.element("book-storms.pdf")?.value, "Not tonight")
        let start = try XCTUnwrap(h.frame("startSession"))
        let lastBook = try XCTUnwrap(h.frame("book-faq.pdf"))
        XCTAssertGreaterThan(start.minY, lastBook.maxY - 1, "Start Session is the last row under the books")
        XCTAssertNotNil(h.frame("addBook"))
    }

    func testPastSessionsAndGoodAnswersFollowTheBooks() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.oneBook) }
        let past = try XCTUnwrap(h.element("pastSession-\(GamePageFixtures.pastSessions[1].id)"))
        XCTAssertTrue(past.label.contains("14 Nov"), past.label)
        XCTAssertGreaterThan(past.frame.minY, try XCTUnwrap(h.frame("startSession")).maxY)
        XCTAssertNil(h.frame("continueSession"))
    }

    func testOpeningReplacesStartWithProgress() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.opening) }
        XCTAssertNil(h.frame("startSession"))
        XCTAssertTrue(h.elements.contains { $0.label == "Opening the rulebooks" })
    }

    /// At the largest text size every row stays inside the 13 mini's width, light and dark.
    func testLargestTextFitsTheMini() async throws {
        for dark in [false, true] {
            let h = await hosted(typeSize: .accessibility5, dark: dark) { GamePageFixtures.page(GamePageFixtures.ongoing) }
            XCTAssertNotNil(h.frame("continueSession"))
            for e in h.elements where e.identifier.hasPrefix("book-") || e.identifier == "continueSession" || e.identifier == "endSession" {
                XCTAssertLessThanOrEqual(e.frame.maxX, Self.mini.width + 0.5, "\(e.identifier) runs off screen")
                XCTAssertGreaterThanOrEqual(e.frame.minX, -0.5)
            }
        }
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
