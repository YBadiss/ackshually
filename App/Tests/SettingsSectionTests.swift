import XCTest
import SwiftUI
@testable import Ackshually

/// Who sees which Settings sections (decision 2026-11-29-settings-for-developers), Demo Answers only for them,
/// and Appearance → the colour scheme the app applies.
@MainActor
final class SettingsSectionTests: XCTestCase {
    func testEveryoneGetsAppearanceDevelopersAndDebugBuildsGetEverything() {
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, developer: false), [.appearance])
        XCTAssertEqual(SettingsSection.visible(debugBuild: false, developer: true), SettingsSection.allCases)
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, developer: false), SettingsSection.allCases)
        XCTAssertEqual(SettingsSection.visible(debugBuild: true, developer: true), SettingsSection.allCases)
        XCTAssertEqual(SettingsSection.allCases.first, .appearance, "Appearance comes first")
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
        XCTAssertEqual(AppDependencies.inMemory().settingsSections, SettingsSection.allCases)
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
