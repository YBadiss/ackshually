import XCTest
import SwiftUI
@testable import Ackshually

/// See the Rule is white on the mic's red, in the light and in the dark (an early build had black on red).
@MainActor
final class RuleButtonTests: XCTestCase {
    func testItIsWhiteOnRed() async throws {
        for dark in [false, true] {
            let h = HostedView(size: CGSize(width: 300, height: 100), dark: dark) { RuleButton(rule: RuleLink(kind: .rule, page: "p.3")) {} }
            await h.settle()
            await h.settleRendering()
            defer { h.close() }
            let button = try XCTUnwrap(h.frame("seeRule"))
            let pixels = try h.image(scale: 2).lumas(in: button.insetBy(dx: button.height / 2, dy: button.height / 4))
            XCTAssertGreaterThan(pixels.max() ?? 0, 0.95, "white words (dark: \(dark))")
            XCTAssertLessThan(pixels.sorted()[pixels.count / 2], 0.45, "on a dark enough red (dark: \(dark))")
            XCTAssertGreaterThan(pixels.min() ?? 0, 0.15, "nothing black (dark: \(dark))")
        }
    }
}

private extension UIImage {
    /// The luma (0–1) of every pixel in `rect` (points).
    func lumas(in rect: CGRect) throws -> [Double] {
        let cropped = try XCTUnwrap(cgImage?.cropping(to: rect.applying(CGAffineTransform(scaleX: scale, y: scale))))
        var bytes = [UInt8](repeating: 0, count: cropped.width * cropped.height * 4)
        let context = try XCTUnwrap(CGContext(data: &bytes, width: cropped.width, height: cropped.height, bitsPerComponent: 8, bytesPerRow: cropped.width * 4,
                                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(cropped, in: CGRect(x: 0, y: 0, width: cropped.width, height: cropped.height))
        return stride(from: 0, to: bytes.count, by: 4).map {
            (0.299 * Double(bytes[$0]) + 0.587 * Double(bytes[$0 + 1]) + 0.114 * Double(bytes[$0 + 2])) / 255
        }
    }
}
