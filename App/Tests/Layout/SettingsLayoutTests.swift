import XCTest
import SwiftUI
@testable import Ackshually

/// Settings for each kind of user (decision 2026-12-26-simpler-settings).
@MainActor
final class SettingsLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func settings(debug: Bool = false, dark: Bool = false,
                          size: CGSize = CGSize(width: 402, height: 1400)) async -> HostedView {
        let h = HostedView(size: size, dark: dark, safeArea: true) {
            SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in },
                         onDone: {}, buildInfo: Fixtures.buildInfo.text(),
                         sections: SettingsSection.visible(debugBuild: debug),
                         appearance: .constant(.system),
                         account: AccountContent(account: Fixtures.account))
        }
        host = h
        await h.settle()
        return h
    }

    /// Appearance, Account and the build line, nothing else.
    func testEveryoneSeesOnlyAppearanceAccountAndTheBuildLine() async throws {
        for dark in [false, true] {
            let h = await settings(dark: dark)
            let picker = try XCTUnwrap(h.frame("appearancePicker"), "Appearance")
            let account = try XCTUnwrap(h.frame("account"), "Account")
            XCTAssertGreaterThan(account.minY, picker.maxY)
            let line = try XCTUnwrap(h.frame("buildInfo"), "the build line")
            XCTAssertGreaterThan(line.minY, picker.maxY, "the build line comes last")
            for id in ["developerSection", "tokenOverrideField"] {
                XCTAssertNil(h.frame(id), id)
            }
            for label in ["Answers by", "Demo Answers", "Answer Engine", "Model"] {
                XCTAssertFalse(h.elements.contains { $0.label.hasPrefix(label) }, label)
            }
            XCTAssertNotNil(h.frame("closeSettings"))
            h.close()
        }
    }

    /// A Debug build adds which service answers and the token override.
    func testDebugBuildsSeeTheirTools() async throws {
        let h = await settings(debug: true)
        let account = try XCTUnwrap(h.frame("account"))
        // The route row combines its texts into one element.
        let route = try XCTUnwrap(h.elements.first { $0.label.hasPrefix("Answers by ackshually server") }?.frame, "the route")
        XCTAssertGreaterThan(route.minY, account.maxY)
        XCTAssertNotNil(h.frame("developerSection"))
        XCTAssertNotNil(h.frame("buildInfo"))
    }
}
