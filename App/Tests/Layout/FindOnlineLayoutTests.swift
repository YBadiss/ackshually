import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Find Online (S15), hosted in-process from the preview fixtures, one step at a time: every row inside the width
/// (also at the largest text size), the step's one action (Download N; none while processing; Try Again / Back to
/// Results when all failed; Create / Add N Books at the confirm), Open in Browser apart from the tick.
@MainActor
final class FindOnlineLayoutTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(size: CGSize = phone, typeSize: DynamicTypeSize = .large, @ViewBuilder _ view: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true, view)
        host = h
        await h.settle()
        return h
    }

    private func sheet(_ model: FindOnlineModel, size: CGSize = phone, typeSize: DynamicTypeSize = .large) async -> HostedView {
        await hosted(size: size, typeSize: typeSize) { FindOnlineFixtureSheet(model: model) }
    }

    private func confirm(_ content: FoundConfirmContent, typeSize: DynamicTypeSize = .large) async -> HostedView {
        await hosted(typeSize: typeSize) { FoundConfirmView(content: content, covers: [:], loadCover: { _, _, _ in }, actions: .none) }
    }

    private func fits(_ h: HostedView, _ id: String, _ what: String) throws {
        let f = try XCTUnwrap(h.frame(id), what)
        XCTAssertLessThanOrEqual(f.maxX, h.window.bounds.width + 0.5, "\(what) runs off screen")
        XCTAssertGreaterThanOrEqual(f.minX, -0.5, what)
    }

    // MARK: 1 · Found

    func testResultsFitWithDownloadAndOpenInBrowser() async throws {
        for size in [DynamicTypeSize.large, .accessibility5] {
            let h = await sheet(FindOnlineFixtures.results, typeSize: size)
            XCTAssertTrue(h.elements.contains { $0.identifier == "findDownload" && $0.label == "Download 3 Books" }, "the download icon (\(size))")
            XCTAssertFalse(h.elements.contains { $0.label.hasPrefix("Add") }, "no Add at this step")
            XCTAssertTrue(h.elements.contains { $0.label == "3 selected" }, "the count under the title (\(size))")
            var seen = 0
            for row in FindOnlineFixtures.rows() {
                let name = row.book.url.lastPathComponent
                guard let rowFrame = h.frame("found-\(name)") else { continue }
                seen += 1
                try fits(h, "found-\(name)", "\(row.book.title) at \(size)")
                let preview = try XCTUnwrap(h.frame("preview-\(name)"), "Open in Browser on \(row.book.title)")
                XCTAssertFalse(preview.intersects(rowFrame.insetBy(dx: 1, dy: 1)), "looking never ticks")
                XCTAssertLessThanOrEqual(preview.maxX, h.window.bounds.width + 0.5)
                XCTAssertGreaterThanOrEqual(preview.width, 43.5, "a full tap target")
            }
            XCTAssertGreaterThanOrEqual(seen, size == .large ? 4 : 1)
        }
        let h = await sheet(FindOnlineFixtures.results)
        XCTAssertTrue(h.elements.contains { $0.label.contains("a newer Oct 2025 version exists") && $0.value == "Not ticked" })
    }

    func testStatusLineAndGreyedDownload() async throws {
        var h = await sheet(FindOnlineFixtures.searching)
        XCTAssertTrue(h.elements.contains { $0.label.contains("Reading woodlandgames.example") })
        h = await sheet(FindOnlineFixtures.nothing)
        XCTAssertTrue(h.elements.contains { $0.label.contains("No official rulebooks found") })
        h = await sheet(FindOnlineFixtures.failed)
        XCTAssertNotNil(h.frame("findRetry"), "Try Again after a failed search")
        h = await sheet(FindOnlineFixtures.idle)
        XCTAssertNil(h.frame("findStatus"))
        XCTAssertTrue(h.elements.contains { $0.identifier == "findDownload" && $0.label == "Download" }, "greyed with nothing ticked")
    }

    // MARK: 3 · Processing

    func testProcessingShowsEachFilesStepsAndNoAction() async throws {
        for size in [DynamicTypeSize.large, .accessibility5] {
            let h = await sheet(FindOnlineFixtures.processing, typeSize: size)
            XCTAssertTrue(h.elements.contains { $0.label == "Getting 3 Books" }, "the step's title (\(size))")
            XCTAssertNil(h.frame("findDownload"), "no Download while processing")
            XCTAssertNotNil(h.frame("findCancel"), "Cancel stays")
            try fits(h, "processing-law-oct-2025.pdf", "the first file at \(size)")
            for chip in h.frames("step-shrink") { XCTAssertLessThanOrEqual(chip.maxX, h.window.bounds.width + 0.5, "chips wrap at \(size)") }
        }
        let h = await sheet(FindOnlineFixtures.processing)
        XCTAssertTrue(h.elements.contains { $0.label.contains("Shrunk 96 MB → 18 MB") })
        XCTAssertTrue(h.elements.contains { $0.label.contains("Shrink not needed") })
        XCTAssertTrue(h.elements.contains { $0.label.contains("Downloading 40%") })
    }

    func testAllFailedOffersTryAgainBackAndTheBrowser() async throws {
        let h = await sheet(FindOnlineFixtures.allFailed)
        XCTAssertNotNil(h.frame("findTryAgain"))
        XCTAssertNotNil(h.frame("findBackToResults"))
        XCTAssertNotNil(h.frame("openInBrowser"), "the blocked site's row")
        XCTAssertEqual(h.frames("processingError").count, 2)
        XCTAssertNil(h.frame("findDownload"))
    }

    // MARK: 4 · Confirm

    func testConfirmNamesItsResult() async throws {
        for size in [DynamicTypeSize.large, .accessibility5] {
            let h = await confirm(FindOnlineFixtures.confirmNew, typeSize: size)
            XCTAssertTrue(h.elements.contains { $0.identifier == "confirmFound" && $0.label == "Create Woodland Court" }, "the checkmark's label (\(size))")
            try fits(h, "confirmFound", "the checkmark at \(size)")
            XCTAssertTrue(h.elements.contains { $0.label == "New game · 3 books" }, "what it does, under the title (\(size))")
            // The toolbar button can surface twice (the bar item and its content); never as visible text.
            XCTAssertFalse(h.elements.contains { $0.label == "Create Woodland Court" && !$0.traits.contains(.button) }, "no text button")
            XCTAssertNil(h.frame("confirmTarget"), "no game to add to")
            XCTAssertNil(h.frame("confirmFailures"))
            XCTAssertNotNil(h.frame("confirmCancel"))
            if let row = h.frame("review-woodland-law.pdf") {
                XCTAssertLessThanOrEqual(row.maxX, h.window.bounds.width + 0.5, "a book at \(size)")
            }
        }
        let h = await confirm(FindOnlineFixtures.confirmNew)
        XCTAssertNotNil(h.frame("role-woodland-rivers.pdf"), "Core / Add-on per book")
        XCTAssertTrue(h.elements.contains { $0.label.contains("The Law of Woodland Court") }, "the cover text")
    }

    func testConfirmAddsToAMatchingGameAndSaysWhatFailed() async throws {
        let h = await confirm(FindOnlineFixtures.confirmExisting)
        XCTAssertTrue(h.elements.contains { $0.identifier == "confirmFound" && $0.label == "Add 2 Books to Power Plant Rush" })
        XCTAssertTrue(h.elements.contains { $0.label == "Adding 2 books" })
        XCTAssertNotNil(h.frame("confirmTarget"), "Add to it or Create New Game")
        let note = try XCTUnwrap(h.elements.first { $0.identifier == "confirmFailures" })
        XCTAssertTrue(note.label.contains("2 of 3 ready · 1 failed"), note.label)
    }

    func testLandscapeAndIPad() async throws {
        for size in [CGSize(width: 874, height: 402), CGSize(width: 1024, height: 1366)] {
            let h = await sheet(FindOnlineFixtures.results, size: size)
            let f = try XCTUnwrap(h.frame("found-law-oct-2025.pdf"), "\(size)")
            XCTAssertLessThanOrEqual(f.maxX, h.window.bounds.width + 0.5)
        }
    }

    /// Owner's rule (2026-12-01): buttons are icons, and every icon has a VoiceOver label.
    func testEveryIconButtonHasALabel() async throws {
        var h = await sheet(FindOnlineFixtures.results)
        let ids = ["findCancel", "findDownload"] + FindOnlineFixtures.rows().map { "preview-\($0.book.url.lastPathComponent)" }
        for id in ids {
            let e = try XCTUnwrap(h.elements.first { $0.identifier == id }, id)
            XCTAssertFalse(e.label.isEmpty, "\(id) has a label")
        }
        h = await sheet(FindOnlineFixtures.allFailed)
        for id in ["findTryAgain", "findBackToResults", "openInBrowser"] {
            XCTAssertFalse(try XCTUnwrap(h.elements.first { $0.identifier == id }, id).label.isEmpty, id)
        }
        XCTAssertEqual(h.elements.first { $0.identifier == "openInBrowser" }?.label, "Open Law of Woodland Court in Browser")
        h = await sheet(FindOnlineFixtures.failed)
        XCTAssertEqual(h.elements.first { $0.identifier == "findRetry" }?.label, "Try Again")
        h = await confirm(FindOnlineFixtures.confirmNew)
        XCTAssertFalse(try XCTUnwrap(h.elements.first { $0.identifier == "confirmCancel" }).label.isEmpty)
    }
}
