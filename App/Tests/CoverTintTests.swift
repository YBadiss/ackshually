import XCTest
import UIKit
@testable import Ackshually

/// The ask screen's colour, taken from the game's cover.
@MainActor
final class CoverTintTests: XCTestCase {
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
        XCTAssertNil(CoverTint.backdrop(for: GameFixtures.covers["faq.pdf"]), "the made-up FAQ cover is grey")
    }
}
