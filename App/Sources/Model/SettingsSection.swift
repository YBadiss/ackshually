import Foundation

/// The sections Settings can show, and who sees which (decision 2026-11-29-settings-for-developers): Appearance
/// for everyone; the rest only in Debug builds or when the server says the session is a developer's
/// (`DEVELOPER_SUBJECTS`).
enum SettingsSection: CaseIterable, Identifiable, Sendable {
    case appearance
    /// Which service answers (RouteStatusRow).
    case route
    case demoAnswers
    /// Token override (Debug only) and Remove All Games.
    case developer
    case answerEngine
    /// Which recognizer dictation uses (`VoiceEngine`).
    case voiceEngine

    var id: Self { self }

    var isDeveloperOnly: Bool { self != .appearance }

    /// What Settings shows: everything for a developer (or any Debug build), else the sections for everyone.
    static func visible(debugBuild: Bool = isDebugBuild, developer: Bool) -> [SettingsSection] {
        allCases.filter { !$0.isDeveloperOnly || debugBuild || developer }
    }

    /// This build's sections for the developer flag the last session brought (`AppSettings.lastSessionDeveloper`).
    static func visible(for settings: any AppSettings) -> [SettingsSection] {
        visible(developer: settings.lastSessionDeveloper)
    }

    /// The Settings button shows only when there is something to set (no empty Settings screen).
    static func showsButton(_ sections: [SettingsSection]) -> Bool { !sections.isEmpty }

    static var isDebugBuild: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }
}
