import XCTest
import SwiftUI
@testable import Ackshually

/// The answer sheet's detents hold still while it comes up (#134). On iOS 26 the sheet's own bottom safe area changes
/// as it moves (34, 30, 28, 27…); detent heights that used it moved the sheet again, and asking a question froze the
/// app. In a plain window, not `HostedView`: that one turns animations off, and the inset only changes while moving.
@MainActor
final class AnswerSheetDetentTests: XCTestCase {
    private var window: UIWindow?

    override func tearDown() async throws {
        window?.isHidden = true
        window?.rootViewController = nil
        window = nil
        UIView.setAnimationsEnabled(false)
    }

    func testTheDetentHoldsStillWhileTheSheetComesUp() async throws {
        UIView.setAnimationsEnabled(true)
        for detent in [SheetDetent.collapsed, .medium] {
            let log = HeightLog()
            let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let w = UIWindow(windowScene: scene)
            window = w
            w.rootViewController = UIHostingController(rootView: SheetHost(model: Fixtures.model(detent: detent), log: log).themed())
            w.makeKeyAndVisible()
            for _ in 0..<100 where log.heights.isEmpty { try await Task.sleep(for: .milliseconds(30)) }
            // The sheet's way up, and long enough after it for a second move.
            try await Task.sleep(for: .seconds(1.5))
            XCTAssertGreaterThan(log.heights.first ?? 0, 100, "\(detent)")
            XCTAssertEqual(log.heights.count, 1, "\(detent): one height, set once: \(log.heights)")
            w.isHidden = true
            w.rootViewController = nil
        }
    }

    /// The last row sits just above the ask bar: the home indicator's space used to be counted twice, leaving a gap.
    func testTheWholeAnswerEndsJustAboveTheBar() async throws {
        let log = HeightLog()
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let w = UIWindow(windowScene: scene)
        window = w
        w.rootViewController = UIHostingController(rootView: SheetHost(model: Fixtures.model(), log: log).themed())
        w.makeKeyAndVisible()
        for _ in 0..<100 where log.heights.isEmpty { try await Task.sleep(for: .milliseconds(30)) }
        try await Task.sleep(for: .seconds(1))
        let all = HostedView.elements(in: w)
        func frame(_ id: String) throws -> CGRect { try XCTUnwrap(all.first { $0.identifier == id }?.frame, "\(id) in \(all.map { ($0.identifier, $0.label, $0.frame) })") }
        let bar = try frame("askBar"), row = try frame("branch-0")
        let gap = bar.minY - row.maxY
        XCTAssertGreaterThanOrEqual(gap, 8, "\(log.heights) \(all.map { ($0.identifier, $0.frame) })")
        XCTAssertLessThanOrEqual(gap, 32, "\(log.heights) \(w.frame) bar \(bar) row \(row)")
    }
}

@MainActor private final class HeightLog { var heights: [CGFloat] = [] }

private struct SheetHost: View {
    var model: ViewerModel
    var log: HeightLog
    @State private var window = Window()
    @State private var presented = false

    private struct Window: Equatable { var height: CGFloat = 0; var safeBottom: CGFloat = 0 }

    var body: some View {
        Color.white
            .onGeometryChange(for: Window.self) {
                Window(height: $0.size.height + $0.safeAreaInsets.bottom, safeBottom: $0.safeAreaInsets.bottom)
            } action: { window = $0; presented = true }
            // Captured here: read only inside the sheet, it stays what it was before the window was measured (0).
            .sheet(isPresented: $presented) { [window] in
                AnswerSheet(model: model, containerHeight: window.height, bottomInset: window.safeBottom) {
                    if let height = $0 { log.heights.append(height) }
                }
                .themed()
            }
    }
}
