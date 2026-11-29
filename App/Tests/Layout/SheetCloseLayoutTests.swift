import XCTest
import SwiftUI
@testable import Ackshually

/// How sheets close (#34): ✕ (`role: .close`) on the leading side where nothing is committed (Settings, Answer
/// Details, the session's Questions); ✓ or a named action only to commit (Add, End Session).
@MainActor
final class SheetCloseLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func hosted(@ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: CGSize(width: 402, height: 874), safeArea: true, content)
        host = h
        await h.settle()
        return h
    }

    private func assertClosesWithX(_ h: HostedView, _ id: String, _ sheet: String) throws {
        let close = try XCTUnwrap(h.element(id), "\(sheet): no \(id)")
        XCTAssertEqual(close.label, "Close", sheet)
        XCTAssertLessThan(close.frame.midX, h.window.bounds.midX, "\(sheet): ✕ on the leading side")
        XCTAssertFalse(h.elements.contains { $0.label == "Done" }, "\(sheet): no Done")
    }

    func testSettingsClosesWithX() async throws {
        let h = await hosted {
            SettingsView(status: Fixtures.routeDevToken, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        }
        try assertClosesWithX(h, "closeSettings", "Settings")
    }

    func testAnswerDetailsClosesWithX() async throws {
        let h = await hosted {
            AnswerDetailsView(reports: Fixtures.evidenceReports, route: "ackshually server", onCopy: {}, onDone: {})
        }
        try assertClosesWithX(h, "closeAnswerDetails", "Answer Details")
    }

    /// The session's Questions (S12) are read-only: ✕, and End Session as the named action.
    func testQuestionsCloseWithX() async throws {
        let h = await hosted {
            SessionQuestionsSheet(content: GamePageFixtures.questions, onSelect: { _ in }, onEnd: {}, onClose: {})
        }
        try assertClosesWithX(h, "closeQuestions", "Questions")
        XCTAssertEqual(h.element("questionsEndSession")?.label, "End Session")
    }
}
