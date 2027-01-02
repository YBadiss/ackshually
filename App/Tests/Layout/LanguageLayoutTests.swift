import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Languages on screen (#102), hosted in-process from the preview fixtures: the language picker in a game's settings, and
/// S14's language line.
@MainActor
final class LanguageLayoutTests: XCTestCase {
    private static let mini = CGSize(width: 375, height: 812)
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(size: CGSize = mini, typeSize: DynamicTypeSize = .large, @ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true, content)
        host = h
        await h.settle()
        return h
    }

    private func inside(_ h: HostedView, _ f: CGRect, _ what: String) {
        XCTAssertGreaterThanOrEqual(f.minX, -0.5, what)
        XCTAssertLessThanOrEqual(f.maxX, h.window.bounds.width + 0.5, "\(what) runs off screen")
    }

    /// Only for a game with rulebooks in several languages, above the books.
    func testAGameInTwoLanguagesHasAPicker() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(typeSize: typeSize) { GameFixtures.settings(GameFixtures.twoLanguages) }
            let picker = try XCTUnwrap(h.element("playLanguage"), "\(typeSize)")
            inside(h, picker.frame, "the picker at \(typeSize)")
            XCTAssertTrue("\(picker.label) \(picker.value)".contains("French"), "\(picker)")
            XCTAssertNotNil(h.frame("addOn-riviere.pdf"), "the French add-on")
            XCTAssertNil(h.frame("addOn-riverfolk.pdf"), "not the English one")
        }
        let one = await hosted { GameFixtures.settings(GameFixtures.withAddOns) }
        XCTAssertNil(one.frame("playLanguage"))
    }

    func testTheReviewShowsEachBooksLanguage() async throws {
        let h = await hosted(size: CGSize(width: 402, height: 874)) {
            List {
                ReviewBookRow(book: ImportBatch.Book(fileName: "loi.pdf", title: "La Loi de Root", language: "fr"), cover: nil, role: .core,
                              onSetRole: { _ in })
                ReviewBookRow(book: ImportBatch.Book(fileName: "scan.pdf", title: "Scan"), cover: nil, role: .core, onSetRole: { _ in })
            }
            .themed()
        }
        let lines = h.elements.filter { $0.identifier == "reviewLanguage" }.map(\.label)
        XCTAssertEqual(lines, ["French", "Language unknown"])
    }
}
