import XCTest
import SwiftUI
@testable import Ackshually

/// Appearance applied the way the app root applies it (`preferredColorScheme`): the window follows each choice,
/// and System gives the system's back after Dark (the simulator is light: Dark is a change).
@MainActor
final class AppearanceLayoutTests: XCTestCase {
    private struct Probe: View {
        @Environment(\.colorScheme) private var scheme
        var body: some View {
            Text("probe").accessibilityIdentifier("probe").accessibilityValue(scheme == .dark ? "dark" : "light")
        }
    }

    private struct Root: View {
        var appearance: AppearanceModel
        var body: some View { Probe().preferredColorScheme(appearance.setting.colorScheme) }
    }

    func testTheWindowFollowsTheSetting() async throws {
        let model = AppearanceModel(settings: InMemorySettings())
        let h = HostedView(size: CGSize(width: 402, height: 400), dark: nil, safeArea: true) { Root(appearance: model) }
        defer { h.close() }
        await h.settle()
        let system = try XCTUnwrap(h.element("probe")?.value, "the simulator's appearance")
        model.setting = .dark
        await h.settle()
        XCTAssertEqual(h.element("probe")?.value, "dark")
        model.setting = .system
        await h.settle()
        XCTAssertEqual(h.element("probe")?.value, system, "back to the system's")
        model.setting = .light
        await h.settle()
        XCTAssertEqual(h.element("probe")?.value, "light")
    }
}
