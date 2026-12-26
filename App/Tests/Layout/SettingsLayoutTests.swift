import XCTest
import SwiftUI
@testable import Ackshually

/// Settings for each kind of user (decision 2026-11-29-settings-for-developers), and My Games without the
/// Settings button when a user has no settings.
@MainActor
final class SettingsLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func settings(developer: Bool, admin: Bool = false, dark: Bool = false,
                          size: CGSize = CGSize(width: 402, height: 1400)) async -> HostedView {
        let h = HostedView(size: size, dark: dark, safeArea: true) {
            SettingsView(status: Fixtures.routeAccount, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in },
                         onDone: {}, buildInfo: Fixtures.buildInfo.text(),
                         sections: SettingsSection.visible(debugBuild: false, developer: developer, admin: admin),
                         appearance: .constant(.system), admin: AdminContent(usage: Fixtures.adminUsage),
                         account: AccountContent(account: Fixtures.account))
        }
        host = h
        await h.settle()
        return h
    }

    /// Not a developer: Appearance, Account and the build line, nothing else (no route, Demo Answers, Developer or engine).
    func testEveryoneSeesOnlyAppearanceAccountAndTheBuildLine() async throws {
        for dark in [false, true] {
            let h = await settings(developer: false, dark: dark)
            let picker = try XCTUnwrap(h.frame("appearancePicker"), "Appearance")
            let account = try XCTUnwrap(h.frame("account"), "Account")
            XCTAssertGreaterThan(account.minY, picker.maxY)
            let line = try XCTUnwrap(h.frame("buildInfo"), "the build line")
            XCTAssertGreaterThan(line.minY, picker.maxY, "the build line comes last")
            for id in ["developerSection", "removeAllGames", "tokenOverrideField", "adminTotal", "adminSubject-device:28321e727978"] {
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

    /// The owner's phone (decision 2026-12-05-admin-usage-and-caps): Admin right after Appearance, the total and default
    /// caps, then one row per device inside the margins; a developer who isn't an admin doesn't get it.
    func testAdminSeesSpendPerDevice() async throws {
        for (size, dark) in [(CGSize(width: 402, height: 1600), false), (CGSize(width: 375, height: 1600), true)] {
            let h = await settings(developer: false, admin: true, dark: dark, size: size)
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
            XCTAssertTrue(h.elements.contains { $0.label.contains("Yacine's iPhone") }, "a device's label shows")
            h.close()
        }
        let dev = await settings(developer: true, admin: false)
        XCTAssertNil(dev.frame("adminTotal"), "a developer who isn't an admin")
    }

    /// A user with no settings gets no button (not an empty Settings screen); ＋ stays.
    func testMyGamesWithoutSettings() async throws {
        let h = HostedView(size: CGSize(width: 402, height: 874), safeArea: true) {
            NavigationStack {
                List {}
                    .navigationTitle("My Games")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar { LibraryToolbar(onSearchWeb: {}, onPasteLink: {}, onAdd: {}, onSettings: nil) }
            }
        }
        host = h
        await h.settle()
        XCTAssertNil(h.frame("settings"))
        XCTAssertNotNil(h.frame("addRulebook"))
    }
}

