import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Find Online (S15), hosted in-process from the preview fixtures: every row inside the width (also at the largest
/// text size), Add N counting the ticked rows, the older version's note, a failed download's message and Open in
/// Safari, and the status line.
@MainActor
final class FindOnlineLayoutTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(_ model: FindOnlineModel, size: CGSize = phone, typeSize: DynamicTypeSize = .large) async -> HostedView {
        host?.close()
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true) { FindOnlineFixtureSheet(model: model) }
        host = h
        await h.settle()
        return h
    }

    func testResultsFitAndAddCountsTheTickedRows() async throws {
        for size in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(FindOnlineFixtures.results, typeSize: size)
            XCTAssertNotNil(h.frame("findQuery"), "the field (\(size))")
            XCTAssertTrue(h.elements.contains { $0.label == "Add 3" }, "Add N (\(size))")
            var seen = 0
            for row in FindOnlineFixtures.rows() {
                guard let f = h.frame("found-\(row.book.url.lastPathComponent)") else { continue }
                seen += 1
                XCTAssertLessThanOrEqual(f.maxX, h.window.bounds.width + 0.5, "\(row.book.title) runs off screen at \(size)")
                XCTAssertGreaterThanOrEqual(f.minX, -0.5)
            }
            XCTAssertGreaterThanOrEqual(seen, size == .large ? 4 : 1, "rows on screen at \(size)")
        }
        let h = await hosted(FindOnlineFixtures.results)
        XCTAssertTrue(h.elements.contains { $0.label.contains("a newer Oct 2025 version exists") && $0.value == "Not ticked" },
                      "the older version says a newer one exists, unticked")
    }

    /// Every row has Open in Browser beside its tick, apart from it (looking never ticks), inside the width, at the
    /// default and the largest text size.
    func testEveryRowCanBeOpenedInTheBrowser() async throws {
        for size in [DynamicTypeSize.large, .accessibility5] {
            let h = await hosted(FindOnlineFixtures.results, typeSize: size)
            var seen = 0
            for row in FindOnlineFixtures.rows() {
                let name = row.book.url.lastPathComponent
                guard let rowFrame = h.frame("found-\(name)") else { continue }
                let preview = try XCTUnwrap(h.frame("preview-\(name)"), "\(row.book.title) at \(size)")
                seen += 1
                XCTAssertFalse(preview.intersects(rowFrame.insetBy(dx: 1, dy: 1)), "the browser button isn't part of the tick's button")
                XCTAssertLessThanOrEqual(preview.maxX, h.window.bounds.width + 0.5, "inside the width at \(size)")
                XCTAssertGreaterThanOrEqual(preview.width, 43.5, "a full tap target")
            }
            XCTAssertGreaterThan(seen, 0)
        }
        let h = await hosted(FindOnlineFixtures.noPDF)
        XCTAssertNotNil(h.frame("preview-moonlit-harbour"), "a link row has it too")
    }

    func testAFailedDownloadShowsItsMessageAndSafari() async throws {
        let h = await hosted(FindOnlineFixtures.downloadFailed)
        XCTAssertNotNil(h.frame("foundError"))
        XCTAssertTrue(h.elements.contains { $0.identifier == "openInSafari" && $0.label == "Open in Browser" })
        XCTAssertTrue(h.elements.contains { $0.label == "Add 1" })
    }

    func testStatusLine() async throws {
        var h = await hosted(FindOnlineFixtures.searching)
        XCTAssertNotNil(h.frame("findStatus"))
        XCTAssertTrue(h.elements.contains { $0.label.contains("Reading woodlandgames.example") })
        h = await hosted(FindOnlineFixtures.nothing)
        XCTAssertTrue(h.elements.contains { $0.label.contains("No official rulebooks found") })
        h = await hosted(FindOnlineFixtures.failed)
        XCTAssertNotNil(h.frame("findRetry"), "Try Again after a failed search")
        h = await hosted(FindOnlineFixtures.idle)
        XCTAssertNil(h.frame("findStatus"))
        XCTAssertTrue(h.elements.contains { $0.label == "Add" }, "nothing ticked yet")
    }

    func testLandscapeAndIPad() async throws {
        for size in [CGSize(width: 874, height: 402), CGSize(width: 1024, height: 1366)] {
            let h = await hosted(FindOnlineFixtures.results, size: size)
            let f = try XCTUnwrap(h.frame("found-law-oct-2025.pdf"), "\(size)")
            XCTAssertLessThanOrEqual(f.maxX, h.window.bounds.width + 0.5)
        }
    }
}
