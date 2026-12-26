import XCTest
import SwiftUI
@testable import Ackshually

/// Who sees which Settings sections (decision 2026-11-29-settings-for-developers), Demo Answers only for them,
/// and Appearance → the colour scheme the app applies.
@MainActor
final class SettingsSectionTests: XCTestCase {
    /// Everything but Admin.
    private let developerSections = SettingsSection.allCases.filter { $0 != .admin }

    func testEveryoneGetsAppearanceAndAccountDevelopersAndDebugBuildsGetEverything() {
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, developer: false), [.appearance, .account])
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, developer: true), developerSections)
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, developer: false), developerSections)
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, developer: true), developerSections)
        XCTAssertEqual(SettingsSection.allCases.first, .appearance, "Appearance comes first")
    }

    /// Admin only when the server says so (decision 2026-12-05-admin-usage-and-caps), Debug build or not, right after
    /// Appearance and Account.
    func testAdminOnlyForAnAdmin() {
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, developer: false, admin: true), [.appearance, .account, .admin])
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, developer: true, admin: true), SettingsSection.allCases)
        for debugBuild in [false, true] {
            XCTAssertFalse(SettingsSection.visible(debugBuild: debugBuild, developer: true).contains(.admin))
        }
        XCTAssertTrue(AppDependencies.inMemory(settings: InMemorySettings(lastSessionAdmin: true)).settingsSections.contains(.admin))
    }

    func testTheButtonHidesOnlyWhenThereIsNothingToSet() {
        XCTAssertFalse(SettingsSection.showsButton([]), "no empty Settings screen")
        for debugBuild in [false, true] {
            for developer in [false, true] {
                XCTAssertTrue(SettingsSection.showsButton(SettingsSection.visible(debugBuild: debugBuild, developer: developer)))
            }
        }
    }

    /// Tests run in Debug: every section, whatever the session said.
    func testThisDebugBuildShowsEverything() {
        XCTAssertTrue(SettingsSection.isDebugBuild)
        XCTAssertEqual(AppDependencies.inMemory().settingsSections, developerSections)
        XCTAssertTrue(LibraryModel(dependencies: .inMemory()).showsSettings)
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
