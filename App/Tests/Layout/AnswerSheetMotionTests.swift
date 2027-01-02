import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// The answer sheet's moves on screen, frame by frame (owner's recording, 2026-12-28): it goes from one height to the
/// next without a detour when the answer is done, and nothing of it, its glass included, is left once the viewer is
/// popped. In a plain window, not `HostedView`: that one turns animations off.
@MainActor
final class AnswerSheetMotionTests: XCTestCase {
    private var window: UIWindow?

    override func setUp() async throws { UIView.setAnimationsEnabled(true) }

    override func tearDown() async throws {
        window?.isHidden = true
        window?.rootViewController = nil
        window = nil
        UIView.setAnimationsEnabled(false)
    }

    func testTheSheetGoesStraightToItsNewHeightWhenTheAnswerIsDone() async throws {
        let model = Fixtures.model(.streaming)
        try await show(model)
        let start = try sheetTop()

        var live = LiveAnswer(question: "battery", answer: Fixtures.answer)
        live.branches = []
        model.present(live, phase: .done)
        try await assertGoesStraight(from: start)
    }

    /// Asked again in Rules (the user's recording, 2027-01-02: "very jumpy"): the sheet stays exactly where it is.
    func testAskingAgainMovesNothing() async throws {
        let providers = ScriptedProviders()
        let model = ViewerModel(rulebook: Fixtures.rulebook(), providers: providers)
        model.enter(.rules)
        model.present(LiveAnswer(question: batteryQuestion, answer: Fixtures.answer), phase: .done)
        try await show(model)
        let start = try sheetTop()
        model.asking.ask("and with two?")
        for _ in 0..<60 {
            try await Task.sleep(for: .milliseconds(16))
            XCTAssertEqual(try sheetTop(), start, accuracy: 1)
        }
        XCTAssertEqual(model.header?.state, .arriving)
        XCTAssertEqual(model.header?.question, "and with two?")
        XCTAssertFalse(model.header?.waitingLine.isEmpty ?? true)
    }

    private func assertGoesStraight(from start: CGFloat) async throws {
        var tops = [start]
        for _ in 0..<90 {
            try await Task.sleep(for: .milliseconds(16))
            tops.append(try sheetTop())
        }

        let end = try XCTUnwrap(tops.last)
        XCTAssertGreaterThan(abs(end - start), 4, "another height, else this checks nothing")
        // A spring may overshoot a little; the bug was a jump to the collapsed height, over 100 pt away.
        let allowed = (min(start, end) - 12)...(max(start, end) + 12)
        XCTAssertTrue(tops.allSatisfy(allowed.contains), "one move, no detour: \(tops.map { Int($0) })")
    }

    func testNothingOfTheSheetIsLeftOnceItsViewerIsPopped() async throws {
        let model = Fixtures.model()
        try await show(model)
        XCTAssertGreaterThan(try coloursOnScreen(), 1, "the sheet is up")

        model.presentation.sheetLeaving = true
        try await Task.sleep(for: .milliseconds(100))
        XCTAssertEqual(try coloursOnScreen(), 1, "only the plain background is left: no text, no glass")

        // The edge swipe let go half-way: the viewer is on top again.
        model.presentation.sheetLeaving = false
        try await Task.sleep(for: .milliseconds(100))
        XCTAssertGreaterThan(try coloursOnScreen(), 1, "the sheet is back")
    }

    private func show(_ model: ViewerModel) async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let w = UIWindow(windowScene: scene)
        window = w
        w.rootViewController = UIViewController()
        w.makeKeyAndVisible()
        w.rootViewController = UIHostingController(rootView: SheetOverPlainPage(
            model: model, height: w.bounds.height, bottomInset: w.safeAreaInsets.bottom).themed())
        for _ in 0..<100 where w.rootViewController?.presentedViewController == nil { try await Task.sleep(for: .milliseconds(30)) }
        try await Task.sleep(for: .seconds(1.5))
    }

    /// The sheet's top edge as drawn right now, animations included.
    private func sheetTop() throws -> CGFloat {
        let w = try XCTUnwrap(window)
        let view = try XCTUnwrap(w.rootViewController?.presentedViewController?.view)
        let drawn = view.layer.presentation() ?? view.layer
        return drawn.convert(drawn.bounds, to: w.layer.presentation() ?? w.layer).minY
    }

    /// How many clearly different colours the lower half of the window shows (on a coarse grid).
    private func coloursOnScreen() throws -> Int {
        let w = try XCTUnwrap(window)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.preferredRange = .standard
        let image = UIGraphicsImageRenderer(bounds: w.bounds, format: format).image { _ in
            w.drawHierarchy(in: w.bounds, afterScreenUpdates: true)
        }
        let cg = try XCTUnwrap(image.cgImage)
        let width = cg.width, height = cg.height
        var bytes = [UInt8](repeating: 0, count: width * height * 4)
        let context = try XCTUnwrap(CGContext(data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
        var seen = Set<[UInt8]>()
        for y in stride(from: height / 2, to: height - 40, by: 6) {
            for x in stride(from: 6, to: width - 6, by: 6) {
                let i = (y * width + x) * 4
                seen.insert(bytes[i..<(i + 3)].map { $0 / 8 })
            }
        }
        return seen.count
    }
}

private struct SheetOverPlainPage: View {
    var model: ViewerModel
    var height: CGFloat
    var bottomInset: CGFloat

    var body: some View {
        Color(red: 0.2, green: 0.5, blue: 0.8)
            .ignoresSafeArea()
            .sheet(isPresented: .constant(true)) {
                AnswerSheet(model: model, containerHeight: height, bottomInset: bottomInset) { _ in }
                    .themed()
            }
    }
}
