import XCTest
import SwiftUI
@testable import Ackshually

/// Who sees which Settings sections (decision 2026-12-26-simpler-settings), and Appearance → the colour scheme the app applies.
@MainActor
final class SettingsSectionTests: XCTestCase {
    func testEveryoneGetsAppearanceAndAccountAndAnAdminAlsoAdmin() {
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, admin: false), [.appearance, .account])
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, admin: true), [.appearance, .account, .admin])
    }

    func testDebugBuildsAddTheirOwnToolsButNotAdmin() {
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, admin: false), [.appearance, .account, .route, .developer])
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, admin: true), SettingsSection.allCases)
        XCTAssertTrue(SettingsSection.isDebugBuild, "these tests")
        XCTAssertTrue(AppDependencies.inMemory(settings: InMemorySettings(lastSessionAdmin: true)).settingsSections.contains(.admin))
    }

    func testAppearanceMapsToTheColorScheme() {
        XCTAssertNil(AppearanceSetting.system.colorScheme, "System: the system's")
        XCTAssertEqual(AppearanceSetting.light.colorScheme, .light)
        XCTAssertEqual(AppearanceSetting.dark.colorScheme, .dark)
    }

    func testAppearanceIsKeptInTheSettings() {
        let settings = InMemorySettings()
        let model = AppearanceModel(settings: settings)
        XCTAssertEqual(model.setting, .system, "System by default")
        model.setting = .dark
        XCTAssertEqual(settings.appearance, .dark)
        XCTAssertEqual(AppearanceModel(settings: settings).setting, .dark, "read back at the next launch")
    }

    func testStoredAppearanceIsReadBack() {
        let defaults = UserDefaults.standard
        let old = defaults.object(forKey: "appearance")
        defer { defaults.set(old, forKey: "appearance") }
        let live = UserDefaultsSettings()
        defaults.removeObject(forKey: "appearance")
        XCTAssertEqual(live.appearance, .system)
        live.appearance = .light
        XCTAssertEqual(defaults.string(forKey: "appearance"), "light")
        XCTAssertEqual(UserDefaultsSettings().appearance.colorScheme, .light)
        defaults.set("sepia", forKey: "appearance")
        XCTAssertEqual(live.appearance, .system, "an unknown value falls back to System")
    }
}
