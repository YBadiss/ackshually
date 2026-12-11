import XCTest
import PDFKit
@testable import AckshuallyCore

final class MatcherTests: XCTestCase {
    static let url: URL = {
        let u = FileManager.default.temporaryDirectory.appendingPathComponent("ackshually-fixture-\(UUID()).pdf")
        try! FixtureRulebook.write(to: u)
        return u
    }()

    var matcher: QuoteMatcher { QuoteMatcher(url: Self.url)! }

    func testExact() {
        let m = matcher.match(quote: "you must discard all unused energy", page: 3)
        guard case .matched(let q) = m else { return XCTFail(m.label) }
        XCTAssertEqual(q.errorRate, 0)
        XCTAssertFalse(q.rects.isEmpty)
        for r in q.rects { XCTAssertTrue(r.w > 0.05 && r.h > 0.005 && r.x >= 0 && r.y >= 0 && r.x + r.w <= 1) }
        // Text is drawn in the top half of the page.
        XCTAssertLessThan(q.rects[0].y, 0.5)
    }

    /// Regression (Azul p.3, owner's screenshots): boxes must sit on the quote, not several words
    /// later. The fixture's text starts at x = 72 pt of 612, so a quote that starts a paragraph
    /// starts at the left margin, and a one-line quote gets one rect.
    func testRectsSitOnTheQuote() {
        let m = matcher.match(quote: "Energy may not be traded between players", page: 3)
        guard case .matched(let q) = m else { return XCTFail(m.label) }
        XCTAssertEqual(q.rects.count, 1)
        XCTAssertEqual(q.rects[0].x, 72.0 / 612, accuracy: 0.01)
        XCTAssertGreaterThan(q.geometryScore ?? 0, GlyphLocator.minScore)
        let later = matcher.match(quote: "Scoring: every 3 energy spent on a contract", page: 3).match
        XCTAssertEqual(later?.rects.first?.x ?? 0, 72.0 / 612, accuracy: 0.01)
        XCTAssertGreaterThan(later?.rects.first?.y ?? 0, q.rects[0].y)
    }

    func testWhitespacePunctuationCaseAndLineBreaks() {
        // Spans a line break in the narrow column; different case/punctuation/quotes.
        let m = matcher.match(quote: "a player who owns a Battery — keeps up to 2 unused energy, instead of discarding them", page: 4)
        guard case .matched = m else { return XCTFail(m.label) }
    }

    func testMinorDifferences() {
        // Paraphrase-level typos (2 chars off) still match; the model often drops/changes a word.
        let m = matcher.match(quote: "keeps up to two unused energy instead of discarding them", page: 4)
        guard case .matched(let q) = m else { return XCTFail(m.label) }
        XCTAssertGreaterThan(q.errorRate, 0)
    }

    func testWrongPageIsReported() {
        let m = matcher.match(quote: "discard all unused energy", page: 2)
        guard case .matchedOtherPage(let q, 2) = m else { return XCTFail(m.label) }
        XCTAssertEqual(q.page, 3)
    }

    func testNotInBook() {
        let m = matcher.match(quote: "players may trade energy freely during the auction", page: 3)
        guard case .notMatched = m else { return XCTFail(m.label) }
    }

    func testLigatureAndHyphenNormalization() {
        let a = NormalizedText("Eﬃcient re-\nroll ﬁnal")
        let b = NormalizedText("efficient reroll final")
        XCTAssertEqual(a.chars, b.chars)
    }

    func testBoxChecks() {
        XCTAssertEqual(QuoteMatcher.check(box: .init(x: 0.15, y: 0.55, w: 0.7, h: 0.3)), .ok)
        XCTAssertEqual(QuoteMatcher.check(box: .init(x: 0.5, y: 0.5, w: 0.7, h: 0.3)), .outOfPage)
        XCTAssertEqual(QuoteMatcher.check(box: .init(x: 0.5, y: 0.5, w: 0.0, h: 0.3)), .degenerate)
        XCTAssertEqual(QuoteMatcher.check(box: .init(x: 0, y: 0, w: 1, h: 1)), .wholePage)
        let fig = FixtureRulebook.pages[3].figure!.box
        XCTAssertGreaterThan(fig.iou(.init(x: 0.18, y: 0.5, w: 0.7, h: 0.32)), 0.7)
    }
}
