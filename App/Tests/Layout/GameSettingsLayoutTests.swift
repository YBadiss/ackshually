import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// A game's settings and its past questions, hosted at a small iPhone's size and at the largest text.
@MainActor
final class GameSettingsLayoutTests: XCTestCase {
    private static let mini = CGSize(width: 375, height: 812)

    private func hosted(height: CGFloat = 812, typeSize: DynamicTypeSize = .large, @ViewBuilder _ content: () -> some View) async -> HostedView {
        let h = HostedView(size: CGSize(width: Self.mini.width, height: height), typeSize: typeSize, safeArea: true, content)
        await h.settle()
        return h
    }

    func testTheAddOnsPlayedWithComeFirst() async throws {
        let h = await hosted(height: 1400) { GameFixtures.settings(GameFixtures.withAddOns) }
        defer { h.close() }
        let solar = try XCTUnwrap(h.frame("addOn-\(Library.sampleExpansionFileName)")), core = try XCTUnwrap(h.frame("book-\(GameFixtures.sampleID)"))
        XCTAssertLessThan(solar.maxY, core.minY)
        XCTAssertNil(h.frame("addOn-\(GameFixtures.sampleID)"), "the core book is always played with")
        for id in ["addBook", "renameGame", "deleteGame"] { XCTAssertNotNil(h.frame(id), id) }
    }

    func testAGameWithOneBookHasNothingToTurnOn() async {
        let h = await hosted { GameFixtures.settings(GameFixtures.oneBook) }
        defer { h.close() }
        XCTAssertFalse(h.elements.contains { $0.identifier.hasPrefix("addOn-") || $0.label == "Playing with" })
    }

    func testBookRowsFitAtTheLargestText() async throws {
        let h = await hosted(height: 3000, typeSize: .accessibility5) { GameFixtures.settings(GameFixtures.withAddOns) }
        defer { h.close() }
        for book in GameFixtures.withAddOns.books {
            let menu = try XCTUnwrap(h.frame("bookMenu-\(book.fileName)"), book.title)
            XCTAssertLessThanOrEqual(menu.maxX, Self.mini.width, book.title)
            XCTAssertGreaterThanOrEqual(min(menu.width, menu.height), 44, book.title)
        }
    }

    func testGoodAnswersAreOnTopOfTheQuestions() async throws {
        let h = await hosted { PastQuestionsView(content: GameFixtures.questions, onSelect: { _ in }, onClose: {}).themed() }
        defer { h.close() }
        let headers = ["Good Answers", "Tonight", "Saturday"].map { t in h.elements.first { $0.label == t }?.frame.minY ?? -1 }
        XCTAssertFalse(headers.contains(-1), "\(h.elements.map(\.label))")
        XCTAssertEqual(headers, headers.sorted())
        let empty = await hosted { PastQuestionsView(content: PastQuestionsContent(), onSelect: { _ in }, onClose: {}).themed() }
        defer { empty.close() }
        XCTAssertTrue(empty.elements.contains { $0.label == "No Arguments Yet" })
    }
}
