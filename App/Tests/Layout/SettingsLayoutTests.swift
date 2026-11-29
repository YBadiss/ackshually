import XCTest
import SwiftUI
@testable import Ackshually

/// Settings for each kind of user (decision 2026-11-29-settings-for-developers), and My Games without the
/// Settings button when a user has no settings.
@MainActor
final class SettingsLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func settings(developer: Bool, dark: Bool = false) async -> HostedView {
        let h = HostedView(size: CGSize(width: 402, height: 1400), dark: dark, safeArea: true) {
            SettingsView(status: Fixtures.routeAttested, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in },
                         onDone: {}, buildInfo: Fixtures.buildInfo.text(),
                         sections: SettingsSection.visible(debugBuild: false, developer: developer),
                         appearance: .constant(.system))
        }
        host = h
        await h.settle()
        return h
    }

    /// Not a developer: Appearance and the build line, nothing else (no route, Demo Answers, Developer or engine).
    func testEveryoneSeesOnlyAppearanceAndTheBuildLine() async throws {
        for dark in [false, true] {
            let h = await settings(developer: false, dark: dark)
            let picker = try XCTUnwrap(h.frame("appearancePicker"), "Appearance")
            let line = try XCTUnwrap(h.frame("buildInfo"), "the build line")
            XCTAssertGreaterThan(line.minY, picker.maxY, "the build line comes last")
            for id in ["developerSection", "removeAllGames", "tokenOverrideField"] {
                XCTAssertNil(h.frame(id), id)
            }
            for label in ["Answers by", "Demo Answers", "Answer Engine", "Model"] {
                XCTAssertFalse(h.elements.contains { $0.label.hasPrefix(label) }, label)
            }
            XCTAssertNotNil(h.frame("closeSettings"))
            h.close()
        }
    }

    /// A developer: Appearance first, then everything that was there before.
    func testDevelopersSeeEverySection() async throws {
        let h = await settings(developer: true)
        let picker = try XCTUnwrap(h.frame("appearancePicker"))
        // The route row combines its texts into one element.
        let route = try XCTUnwrap(h.elements.first { $0.label.hasPrefix("Answers by ackshually server") }?.frame, "the route")
        XCTAssertGreaterThan(route.minY, picker.maxY, "Appearance comes first")
        XCTAssertNotNil(h.frame("developerSection"))
        XCTAssertTrue(h.elements.contains { $0.label.hasPrefix("Demo Answers") })
        XCTAssertTrue(h.elements.contains { $0.label.hasPrefix("Effort") })
        XCTAssertNotNil(h.frame("buildInfo"))
    }

    /// A user with no settings gets no button (not an empty Settings screen); ＋ stays.
    func testMyGamesWithoutSettings() async throws {
        let h = HostedView(size: CGSize(width: 402, height: 874), safeArea: true) {
            NavigationStack {
                List {}
                    .navigationTitle("My Games")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar { LibraryToolbar(onAdd: {}, onSettings: nil) }
            }
        }
        host = h
        await h.settle()
        XCTAssertNil(h.frame("settings"))
        XCTAssertNotNil(h.frame("addRulebook"))
    }
}

