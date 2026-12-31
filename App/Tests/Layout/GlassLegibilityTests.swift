import XCTest
import SwiftUI
@testable import Ackshually

/// The glass controls over the PDF stay readable (#48, owner on the 13 mini: "not very readable", the page text
/// shows through behind the placeholder and the icons). Show-through is measured: the same control rendered over
/// the busiest sample page and over a blank page; text and icons are identical in both, so the difference inside
/// the control is the page bleeding through the glass.
@MainActor
final class GlassLegibilityTests: XCTestCase {
    private static let size = CGSize(width: 402, height: 240)

    /// Mean absolute luma difference (0–255) between two renders inside `rect` (window points).
    private func showThrough(_ busy: UIImage, _ blank: UIImage, in rect: CGRect) -> Double {
        func pixels(_ image: UIImage) -> [UInt8] {
            let scale = image.scale
            let r = CGRect(x: rect.minX * scale, y: rect.minY * scale, width: rect.width * scale, height: rect.height * scale).integral
            guard let crop = image.cgImage?.cropping(to: r) else { return [] }
            let w = crop.width, h = crop.height
            var data = [UInt8](repeating: 0, count: w * h * 4)
            let ctx = CGContext(data: &data, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            ctx?.draw(crop, in: CGRect(x: 0, y: 0, width: w, height: h))
            return stride(from: 0, to: data.count, by: 4).map {
                UInt8((0.2126 * Double(data[$0]) + 0.7152 * Double(data[$0 + 1]) + 0.0722 * Double(data[$0 + 2])).rounded())
            }
        }
        let a = pixels(busy), b = pixels(blank)
        guard a.count == b.count, !a.isEmpty else { return .infinity }
        return zip(a, b).map { abs(Double($0) - Double($1)) }.reduce(0, +) / Double(a.count)
    }

    /// The page without text. On iOS 26 dark glass turns light over a plain white page, text and all (readable, but
    /// nothing like the same control over text, which stays dark): a light grey page keeps it dark, so the two
    /// renders still differ only by the text behind the glass.
    private static func blankPage(dark: Bool) -> Color {
        if #available(iOS 27, *) { return .white }
        return dark ? Color(white: 0.8) : .white
    }

    private func render(dark: Bool, busy: Bool, id: String, @ViewBuilder _ control: () -> some View) async -> (UIImage, CGRect?) {
        let h = HostedView(size: Self.size, dark: dark) {
            control()
                .padding(.horizontal, 16)
                .frame(maxHeight: .infinity, alignment: .bottom)
                .padding(.bottom, 24)
                .background { if busy { Fixtures.busyBackdrop } else { Self.blankPage(dark: dark).ignoresSafeArea() } }
        }
        defer { h.close() }
        await h.settle()
        await h.settleRendering()
        let img = h.image(scale: 2)
        if let dir = ProcessInfo.processInfo.environment["GLASS_DEBUG_DIR"] {
            try? img.pngData()?.write(to: URL(filePath: dir).appending(path: "\(id)-\(dark ? "dark" : "light")-\(busy ? "busy" : "blank").png"))
        }
        return (img, h.frame(id))
    }

    /// `id`: an element on the glass (its frame, inset a little, is where show-through is measured).
    private func assertLegible(_ name: String, id: String, @ViewBuilder _ control: () -> some View,
                               file: StaticString = #filePath, line: UInt = #line) async throws {
        for dark in [false, true] {
            let (busy, rect) = await render(dark: dark, busy: true, id: id, control)
            let (blank, _) = await render(dark: dark, busy: false, id: id, control)
            let r = try XCTUnwrap(rect, "\(name): no \(id)", file: file, line: line).insetBy(dx: 4, dy: 2)
            let d = showThrough(busy, blank, in: r)
            print("show-through \(name) \(dark ? "dark" : "light"): \(d)")
            XCTAssertLessThan(d, Self.maxShowThrough, "\(name) (\(dark ? "dark" : "light")): the page shows through the glass (\(d))",
                              file: file, line: line)
        }
    }

    /// Mean luma difference allowed inside a control between a busy and a blank page (0–255).
    private static let maxShowThrough = 2.0

    func testAskFieldIsLegibleOverABusyPage() async throws {
        try await assertLegible("ask field", id: "askField") { AskField(text: .constant(""), photos: .constant([]), voice: AskController(), style: .floating) { _ in } }
    }

    func testWaitingBarIsLegibleOverABusyPage() async throws {
        try await assertLegible("waiting bar", id: "waitingBar") { WaitingBar(question: "Can I keep unused energy with a Battery?") {} }
    }

    func testNoteIsLegibleOverABusyPage() async throws {
        try await assertLegible("note", id: "highlightNote") {
            HighlightOverlay(evidenceIndex: 0, evidenceCount: 1, note: HighlightPlacer.notFoundNote, noteKind: .miss) {}
        }
    }

    /// Reduce Transparency and Increase Contrast: an opaque fill instead of glass.
    func testOpaqueWhenAskedFor() {
        XCTAssertEqual(LegibleGlass.Kind(reduceTransparency: false, increasedContrast: false), .glass)
        XCTAssertEqual(LegibleGlass.Kind(reduceTransparency: true, increasedContrast: false), .opaque)
        XCTAssertEqual(LegibleGlass.Kind(reduceTransparency: false, increasedContrast: true), .opaque)
    }
}
