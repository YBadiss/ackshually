import XCTest
import SwiftUI
@testable import Ackshually

/// Settings for each kind of user (decision 2026-12-26-simpler-settings).
@MainActor
final class SettingsLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func settings(debug: Bool = false, admin: Bool = false, dark: Bool = false,
                          size: CGSize = CGSize(width: 402, height: 1400)) async -> HostedView {
        let h = HostedView(size: size, dark: dark, safeArea: true) {
            SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in },
                         onDone: {}, buildInfo: Fixtures.buildInfo.text(),
                         sections: SettingsSection.visible(debugBuild: debug, admin: admin),
                         appearance: .constant(.system), admin: AdminContent(usage: Fixtures.adminUsage),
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
            for id in ["developerSection", "tokenOverrideField", "adminTotal", "adminSubject-user:6f1d2c3b-0000-4000-8000-000000000001"] {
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
        XCTAssertNil(h.frame("adminTotal"), "not an admin")
        XCTAssertNotNil(h.frame("buildInfo"))
    }

    /// The owner's phone (decision 2026-12-05-admin-usage-and-caps): Admin right after Appearance, the total and default
    /// caps, then one row per person inside the margins.
    func testAdminSeesSpendPerPerson() async throws {
        for (size, dark) in [(CGSize(width: 402, height: 1600), false), (CGSize(width: 375, height: 1600), true)] {
            let h = await settings(admin: true, dark: dark, size: size)
            let picker = try XCTUnwrap(h.frame("appearancePicker"))
            let total = try XCTUnwrap(h.frame("adminTotal"), "today's total")
            let defaultCap = try XCTUnwrap(h.frame("adminDefaultCap"), "the default cap")
            XCTAssertGreaterThan(total.minY, picker.maxY, "Admin comes after Appearance")
            XCTAssertGreaterThan(defaultCap.minY, total.minY)
            var last = defaultCap.maxY
            for s in Fixtures.adminUsage.subjects {
                let row = try XCTUnwrap(h.frame("adminSubject-\(s.subject)"), s.subject)
                XCTAssertGreaterThan(row.minY, last - 1, "\(s.subject) in the server's order")
                XCTAssertGreaterThanOrEqual(row.minX, 16, "inside the margin")
                XCTAssertLessThanOrEqual(row.maxX, size.width - 16)
                last = row.maxY
            }
            XCTAssertTrue(h.elements.contains { $0.label.contains("Sam") }, "a label shows")
            XCTAssertTrue(h.elements.contains { $0.label.contains("ann@example.com") }, "else the email")
            h.close()
        }
    }
}

