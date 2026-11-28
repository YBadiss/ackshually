import XCTest
import SwiftUI
@testable import Ackshually

/// S2 (#56): while the server reads a book's scanned pages, a thin progress line sits just above the ask field,
/// inside the side margins, readable at the largest text size, and gone once every page is read.
@MainActor
final class ScanProgressLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func check(size: CGSize, typeSize: DynamicTypeSize = .large) async throws {
        let model = Fixtures.model(.idle)
        model.preparation.show(.init(done: 3, total: 8, waiting: false))
        let h = HostedView(size: size, typeSize: typeSize, sizeClass: .compact) {
            NavigationStack {
                AdaptiveViewerLayout(model: model, voice: AskController(), document: model.rulebook.pdf, windowSize: size)
                    .navigationTitle(model.rulebook.title).navigationBarTitleDisplayMode(.inline)
            }
        }
        host = h
        await h.settle()
        let line = try XCTUnwrap(h.frame("scanProgress"), "the progress line shows")
        let ask = try XCTUnwrap(h.frame("askField"))
        XCTAssertEqual(h.element("scanProgress")?.label, "Reading scanned pages 3/8")
        XCTAssertLessThanOrEqual(line.maxY, ask.minY, "above the ask field")
        XCTAssertGreaterThanOrEqual(line.minX, 8, "inside the margins")
        XCTAssertLessThanOrEqual(line.maxX, size.width - 8)
        XCTAssertGreaterThan(line.height, 10)

        model.preparation.show(nil)
        await h.settle()
        XCTAssertNil(h.frame("scanProgress"), "gone once every page is read")
    }

    func testAboveTheAskFieldOnAPhone() async throws { try await check(size: CGSize(width: 402, height: 874)) }

    func testSmallPhoneLargestText() async throws {
        try await check(size: CGSize(width: 375, height: 667), typeSize: .accessibility5)
    }
}
