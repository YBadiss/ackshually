import XCTest
import UIKit
import AckshuallyCore
@testable import Ackshually

/// The game page's hero (S13, #71): its two lines, which covers the pile draws, and the backdrop taken from the top
/// cover.
@MainActor
final class GamePageHeroTests: XCTestCase {
    private func session(addOns: [String], books: Int = 1, questions: Int = 6) -> GamePageContent.Session {
        GamePageContent.Session(id: UUID(), day: "Tonight", detail: "", questionCount: questions,
                                books: (0..<books).map { "b\($0).pdf" }, addOns: addOns, started: "Started tonight")
    }

    func testWithLine() {
        XCTAssertEqual(session(addOns: []).withLine, "Base game only")
        XCTAssertEqual(session(addOns: ["Riverfolk"]).withLine, "With Riverfolk")
        XCTAssertEqual(session(addOns: ["Riverfolk", "Underworld"]).withLine, "With Riverfolk and Underworld")
        XCTAssertEqual(session(addOns: ["Riverfolk", "Underworld", "Marauder", "Homeland", "FAQ"]).withLine,
                       "With Riverfolk, Underworld and 3 more")
    }

    func testHeroLine() {
        XCTAssertEqual(session(addOns: []).heroLine, "Started tonight · 6 questions")
        XCTAssertEqual(session(addOns: [], questions: 1).heroLine, "Started tonight · 1 question")
    }

    /// Add-ons on top: the pile draws the last four books and counts the rest.
    func testPileDrawsTheTopFour() {
        let s = session(addOns: [], books: 6)
        XCTAssertEqual(s.pileBooks, ["b2.pdf", "b3.pdf", "b4.pdf", "b5.pdf"])
        XCTAssertEqual(s.hiddenBookCount, 2)
        XCTAssertEqual(session(addOns: [], books: 4).hiddenBookCount, 0)
    }

    /// From a recorded session: core first, add-ons after; "Started …" from the day label.
    func testSessionFromTheLog() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let core = LibraryBook(fileName: "root.pdf", title: "Law of Root", role: .core)
        let river = LibraryBook(fileName: "river.pdf", title: "Riverfolk", role: .addOn)
        let s = GameSession(started: now.addingTimeInterval(-86_400), books: [river, core])
        let c = GamePageContent.Session(s, now: now)
        XCTAssertEqual(c.books, ["root.pdf", "river.pdf"])
        XCTAssertEqual(c.started, "Started yesterday")
        XCTAssertEqual(c.heroLine, "Started yesterday · No questions yet")
        XCTAssertEqual(c.withLine, "With Riverfolk")
    }

    // MARK: Backdrop

    private func solid(_ hex: UInt32) -> UIImage {
        UIGraphicsImageRenderer(size: CGSize(width: 30, height: 40)).image { ctx in
            UIColor(hex: hex).setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 30, height: 40))
        }
    }

    func testBackdropIsTheCoversColourDarkenedAndSaturated() throws {
        let c = try XCTUnwrap(CoverTint.backdrop(for: solid(0xF4C2B0)), "a pale salmon cover has a colour")
        var h: CGFloat = 0, s: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        c.getHue(&h, saturation: &s, brightness: &b, alpha: &a)
        XCTAssertLessThan(abs(h - 16 / 360), 0.03, "same hue")
        XCTAssertGreaterThanOrEqual(s, CoverTint.saturation - 0.01)
        XCTAssertLessThanOrEqual(b, CoverTint.maxBrightness + 0.01, "dark enough for white text")
    }

    func testGreyWhiteOrNoCoverFallsBack() {
        XCTAssertNil(CoverTint.backdrop(for: solid(0xFFFFFF)))
        XCTAssertNil(CoverTint.backdrop(for: solid(0x808080)))
        XCTAssertNil(CoverTint.backdrop(for: nil))
        XCTAssertNil(CoverTint.backdrop(for: GamePageFixtures.covers["faq.pdf"]), "the made-up FAQ cover is grey")
    }
}
