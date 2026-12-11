import XCTest
import PDFKit
@testable import AckshuallyCore

/// Several rulebooks per game (S13): joining the books in play, the page map back to (book, page), and when the
/// contents go with a request.
final class RulebookSetTests: XCTestCase {
    static let base: Data = {
        let u = FileManager.default.temporaryDirectory.appendingPathComponent("ackshually-base-\(UUID()).pdf")
        try! FixtureRulebook.write(to: u)
        return try! Data(contentsOf: u)
    }()

    static let expansion: Data = {
        let u = FileManager.default.temporaryDirectory.appendingPathComponent("ackshually-solar-\(UUID()).pdf")
        try! FixtureRulebook.write(to: u, pages: FixtureRulebook.expansionPages)
        return try! Data(contentsOf: u)
    }()

    private func joined(notInPlay: [String] = ["Storms"]) throws -> JoinedRulebook {
        try XCTUnwrap(RulebookJoiner.join([
            RulebookSource(title: "Power Plant Rush", role: .core, pdf: Self.base),
            RulebookSource(title: "Solar", role: .addOn, pdf: Self.expansion),
        ], gameTitle: "Power Plant Rush", notInPlay: notInPlay))
    }

    // MARK: Joining

    func testJoinPutsEachBooksPagesInARow() throws {
        let j = try joined()
        let doc = try XCTUnwrap(PDFDocument(data: j.pdf))
        XCTAssertEqual(doc.pageCount, 6)
        XCTAssertTrue(doc.page(at: 3)?.string?.contains("Battery") ?? false, "base page 4")
        XCTAssertTrue(doc.page(at: 4)?.string?.contains("Solar Expansion") ?? false, "then the add-on's page 1")
        XCTAssertTrue(doc.page(at: 5)?.string?.contains("keeps up to 3 unused energy") ?? false)
        XCTAssertEqual(j.contents.parts, [
            BookPart(title: "Power Plant Rush", role: .core, firstPage: 1, pageCount: 4),
            BookPart(title: "Solar", role: .addOn, firstPage: 5, pageCount: 2),
        ])
        XCTAssertEqual(j.contents.pageCount, 6)
    }

    func testOneBookIsSentUnchanged() throws {
        let j = try XCTUnwrap(RulebookJoiner.join([RulebookSource(title: "Power Plant Rush", role: .core, pdf: Self.base)],
                                                  gameTitle: "Power Plant Rush"))
        XCTAssertEqual(j.pdf, Self.base, "same bytes: the cache entry from before several books stays warm")
        XCTAssertFalse(j.contents.isJoined)
        XCTAssertFalse(j.contents.needsPromptNote)
    }

    func testUnreadableBookOrNoBooksGiveNothing() {
        XCTAssertNil(RulebookJoiner.join([], gameTitle: "G"))
        XCTAssertNil(RulebookJoiner.join([RulebookSource(title: "A", role: .core, pdf: Self.base),
                                          RulebookSource(title: "B", role: .addOn, pdf: Data("not a pdf".utf8))], gameTitle: "G"))
    }

    // MARK: Page map

    func testDocumentPagesMapBackToBookAndPage() throws {
        let c = try joined().contents
        XCTAssertEqual(c.reference(for: 4), PageReference(book: "Power Plant Rush", page: 4))
        XCTAssertEqual(c.reference(for: 5), PageReference(book: "Solar", page: 1))
        XCTAssertEqual(c.reference(for: 6).label, "Solar p.2")
        XCTAssertEqual(c.reference(for: 6).spokenLabel, "Solar, page 2")
        XCTAssertEqual(c.reference(for: 9), PageReference(book: nil, page: 9), "a page past the end keeps its number")
        XCTAssertEqual(c.documentPage(book: "Solar", page: 2), 6)
        XCTAssertNil(c.documentPage(book: "Solar", page: 3))
        XCTAssertNil(c.documentPage(book: "Storms", page: 1))
        XCTAssertEqual(c.partIndex(of: 5), 1)
    }

    func testOneBookLabelsHaveNoBookName() {
        let c = RulebookContents(gameTitle: "Azul", books: [("Azul", .core, 8)])
        XCTAssertEqual(c.reference(for: 3).label, "p.3")
        XCTAssertEqual(c.reference(for: 3).spokenLabel, "page 3")
    }

    // MARK: Contents sent

    func testOneBookWithUntickedAddOnsStillNeedsContents() {
        let c = RulebookContents(gameTitle: "Root", books: [("Law of Root", .core, 32)], notInPlay: ["Riverfolk"])
        XCTAssertTrue(c.needsPromptNote)
        XCTAssertFalse(c.isJoined)
        XCTAssertFalse(RulebookContents(gameTitle: "Root", books: [("Law of Root", .core, 32)]).needsPromptNote)
    }
}
