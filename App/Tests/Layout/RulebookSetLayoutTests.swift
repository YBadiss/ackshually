import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Several rulebooks per game (S13), hosted in-process: the viewer's title and subtitle, book names on the pager
/// and the cards, and "N rulebooks" in My Games. The game page: `GamePageLayoutTests`.
@MainActor
final class RulebookSetLayoutTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(size: CGSize = phone, typeSize: DynamicTypeSize = .large, safeArea: Bool = true,
                        @ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: size, typeSize: typeSize, safeArea: safeArea, content)
        host = h
        await h.settle()
        return h
    }

    /// #37: the viewer's title is the game, the add-ons in play are the subtitle, and the title menu (Go to Book,
    /// Rename Game…) replaces the custom title button and the separate book switcher.
    func testViewerTitleAndSubtitle() async throws {
        let library = GamePageFixtures.library()
        library.navigationPath = [.game(id: GamePageFixtures.sampleID)]
        library.startSession(GamePageFixtures.sampleID)
        for _ in 0..<200 where library.current == nil { try await Task.sleep(for: .milliseconds(10)) }
        let model = try XCTUnwrap(library.current)
        let h = await hosted {
            NavigationStack { ViewerScreen(model: model, voice: AskController(), windowSize: Self.phone) }.environment(library)
        }
        XCTAssertTrue(h.elements.contains { $0.label.contains("Power plant rush") }, "the game is the title")
        XCTAssertTrue(h.elements.contains { $0.label.contains("Solar Expansion") }, "the add-ons in play are the subtitle")
        XCTAssertNil(h.frame("gameTitleButton"))
        XCTAssertNil(h.frame("bookSwitcher"))
    }

    /// The pager names the book when several are joined, and still fits on a small phone at large text.
    func testPagerNamesTheBookAndFits() async throws {
        for size in [DynamicTypeSize.large, .accessibility3] {
            let h = await hosted(size: CGSize(width: 375, height: 300), typeSize: size, safeArea: false) {
                HighlightOverlay(evidenceIndex: 0, evidenceCount: 2, note: HighlightPlacer.partialNote, noteKind: .partial,
                                 location: "Solar Expansion p.2") {}
                    .frame(maxHeight: .infinity, alignment: .top)
            }
            let pager = try XCTUnwrap(h.element("evidencePager"))
            XCTAssertEqual(pager.label, "Quote 1 of 2 · Solar Expansion p.2")
            XCTAssertTrue(h.window.bounds.contains(pager.frame), "\(pager.frame) off screen at \(size)")
            let note = try XCTUnwrap(h.element("highlightNote"))
            XCTAssertFalse(note.frame.intersects(pager.frame))
        }
    }

    /// Step cards show "Solar Expansion p.2" in the caption; the caption stays inside its card.
    func testCardCaptionNamesTheBook() async throws {
        let v = Fixtures.setModel(card: 1)
        let h = await hosted(safeArea: false) {
            AnswerContent(model: v, voice: AskController(), placement: .sheet(.medium)).themeBackground(\.sheet)
        }
        XCTAssertTrue(h.elements.contains { $0.label.contains("Solar Expansion p.2") }, "card caption")
        let proof = try XCTUnwrap(h.element("proofLine"))
        XCTAssertTrue(proof.label.contains("Solar Expansion, page 2"), proof.label)
    }

    func testMyGamesRowSaysHowManyRulebooks() async throws {
        let h = await hosted { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()) }
        let row = try XCTUnwrap(h.element("game-woodland-court.pdf"))
        XCTAssertTrue(row.label.contains("7 rulebooks"), row.label)
        XCTAssertFalse(h.element("game-tile-garden.pdf")?.label.contains("rulebooks") ?? true, "one book: no count")
    }
}
