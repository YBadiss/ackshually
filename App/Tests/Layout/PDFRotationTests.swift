import XCTest
import SwiftUI
import PDFKit
@testable import Ackshually

/// The evidence is back in view after the viewer changes size (#134). Turning the phone to landscape and back, PDFKit
/// loses the page's zoom and place in the running app (iOS 26: a tiny first page above the answer; iOS 27: a smaller
/// page). It doesn't in a test window, so the tests lose them on purpose while the size changes.
@MainActor
final class PDFRotationTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func pdfView(_ h: HostedView) throws -> PDFView {
        func find(_ v: UIView) -> PDFView? { (v as? PDFView) ?? v.subviews.lazy.compactMap(find).first }
        return try XCTUnwrap(find(h.window))
    }

    private func hosted() async -> HostedView {
        let h = HostedView(size: CGSize(width: 402, height: 874)) {
            PDFViewer(document: Fixtures.pdf, focus: Fixtures.focus(.evidence), bottomObscured: 0, onUserMove: {}, onDoubleTap: {})
        }
        host = h
        await h.settle()
        return h
    }

    /// A new size, and the page zoomed out to its first page as PDFKit leaves it.
    private func turn(_ h: HostedView, _ v: PDFView) async throws {
        h.window.frame.size = CGSize(width: 500, height: 700)
        v.scaleFactor = v.minScaleFactor
        v.go(to: try XCTUnwrap(v.document?.page(at: 0)))
        await h.settle()
    }

    func testTheEvidenceIsBackInViewAfterTurning() async throws {
        let h = await hosted()
        let v = try pdfView(h)
        let page = try XCTUnwrap(v.document?.page(at: Fixtures.focus(.evidence).highlight.page - 1))
        try await turn(h, v)
        XCTAssertEqual(v.bounds.width, 500, "the viewer changed size")
        XCTAssertGreaterThanOrEqual(v.scaleFactor, v.bounds.width / page.bounds(for: .cropBox).width - 0.001, "zoomed to the evidence")
        XCTAssertTrue(v.currentPage === page, "on the evidence's page")
    }

    /// The reader's own zoom or pan is theirs to keep.
    func testAPageTheReaderMovedIsLeftAlone() async throws {
        let h = await hosted()
        let v = try pdfView(h)
        let coordinator = try XCTUnwrap(v.pageOverlayViewProvider as? PDFViewer.Coordinator)
        coordinator.userGesture(BegunGesture())
        try await turn(h, v)
        XCTAssertLessThan(v.scaleFactor, 0.6, "still where the reader left it")
    }
}

private final class BegunGesture: UIPanGestureRecognizer {
    override var state: UIGestureRecognizer.State { get { .began } set {} }
}
