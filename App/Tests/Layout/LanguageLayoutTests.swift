import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Languages on screen (#102), hosted in-process from the preview fixtures: the game page's language picker above the
/// books (only with two languages; a menu when segments don't fit), the session's flag on the hero and the past
/// sessions (read as the language's name), Find Online's language next to the query and its other-language rows
/// marked, and S14's language line.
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

    func testThePickerIsAboveTheBooksInsideTheMargins() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(typeSize: typeSize) { GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh) }
            let picker = try XCTUnwrap(h.frame("sessionLanguage"), "the picker at \(typeSize)")
            inside(h, picker, "the picker at \(typeSize)")
            let book = try XCTUnwrap(h.frame("book-loi-de-root.pdf"), "the French book at \(typeSize)")
            XCTAssertLessThanOrEqual(picker.maxY, book.minY + 0.5, "language first, then the books (\(typeSize))")
            XCTAssertNil(h.frame("book-\(Library.sampleFileName)"), "the English book isn't in the French checklist")
        }
        let small = await hosted(size: CGSize(width: 320, height: 568)) { GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh) }
        inside(small, try XCTUnwrap(small.frame("sessionLanguage")), "the picker on a small iPhone")
    }

    /// The flags take no row of their own: they sit on the heading's line, right-aligned to the margin, on the
    /// smallest iPhone too. At the largest text size they don't fit there, and the menu goes on the line below.
    func testTheFlagsAreOnTheHeadingsLine() async throws {
        for size in [Self.mini, CGSize(width: 320, height: 568)] {
            let h = await hosted(size: size) { GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh) }
            let heading = try XCTUnwrap(h.frame("newSessionHeading"), "the heading at \(size.width)")
            let picker = try XCTUnwrap(h.frame("sessionLanguage"), "the picker at \(size.width)")
            XCTAssertEqual(picker.midY, heading.midY, accuracy: 2, "on the heading's line at \(size.width)")
            XCTAssertEqual(size.width - picker.maxX, heading.minX, accuracy: 1, "right-aligned to the margin at \(size.width)")
        }
        let ax = await hosted(typeSize: .accessibility5) { GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh) }
        let heading = try XCTUnwrap(ax.frame("newSessionHeading"))
        let picker = try XCTUnwrap(ax.frame("sessionLanguage"))
        XCTAssertGreaterThanOrEqual(picker.minY, heading.maxY - 0.5, "below the heading at AX5")
    }

    func testTheFlagsAreReadAsLanguageNames() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh) }
        let picker = try XCTUnwrap(h.frame("sessionLanguage"))
        let labels = h.elements.filter { picker.insetBy(dx: -1, dy: -1).contains($0.frame) && $0.frame.width > 0 }.map(\.label)
        XCTAssertTrue(labels.contains("English") && labels.contains("French"), "\(labels)")
        XCTAssertFalse(labels.contains { $0.contains("🇫🇷") }, "VoiceOver reads the name, not the flag: \(labels)")
    }

    func testOneLanguageHasNoPicker() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.fresh) }
        XCTAssertNil(h.frame("sessionLanguage"))
    }

    func testTheSessionShowsItsLanguageAsAFlagReadAsItsName() async throws {
        let h = await hosted { GamePageFixtures.page(GamePageFixtures.twoLanguages) }
        let hero = try XCTUnwrap(h.element("sessionHero"))
        XCTAssertTrue(hero.label.contains("French"), hero.label)
        XCTAssertFalse(hero.label.contains("🇫🇷"), "VoiceOver reads the name, not the flag")
        let past = try XCTUnwrap(h.elements.first { $0.identifier.hasPrefix("pastSession-") })
        XCTAssertTrue(past.label.contains("English"), past.label)
        // At the largest text size the hero's line still fits.
        let ax = await hosted(typeSize: .accessibility5) { GamePageFixtures.page(GamePageFixtures.twoLanguages) }
        inside(ax, try XCTUnwrap(ax.frame("sessionHero")), "the hero at AX5")
    }

    func testFindOnlineHasTheLanguageNextToTheQueryAndMarksOtherLanguages() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(size: CGSize(width: 402, height: 874), typeSize: typeSize) {
                FindOnlineFixtureSheet(model: FindOnlineFixtures.inFrench)
            }
            let menu = try XCTUnwrap(h.element("findLanguage"), "the language at \(typeSize)")
            XCTAssertEqual(menu.value, "French")
            inside(h, menu.frame, "the language menu at \(typeSize)")
            let query = try XCTUnwrap(h.frame("findQuery"))
            XCTAssertEqual(menu.frame.midY, query.midY, accuracy: query.height, "next to the query (\(typeSize))")
            // Each row is one element for VoiceOver: the mark is part of its label.
            let french = try XCTUnwrap(h.element("found-loi.pdf"), "the French row (\(typeSize))")
            XCTAssertFalse(french.label.contains("In English"), french.label)
            XCTAssertEqual(french.value, "Ticked")
            // At the largest text size the English rows are below the fold.
            guard typeSize == .large else { continue }
            let english = try XCTUnwrap(h.element("found-law-oct-2025.pdf"), "an English row (\(typeSize))")
            XCTAssertTrue(english.label.contains("In English"), english.label)
            XCTAssertEqual(english.value, "Not ticked")
            XCTAssertGreaterThan(english.frame.minY, french.frame.minY, "the French book first (\(typeSize))")
        }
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
