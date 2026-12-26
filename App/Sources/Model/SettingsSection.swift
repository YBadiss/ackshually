import Foundation

/// The sections Settings can show, and who sees which (decision 2026-11-29-settings-for-developers): Appearance
/// and Account for everyone; the rest only in Debug builds or when the server says the session is a developer's
/// (`DEVELOPER_SUBJECTS`). Admin (spend per device, daily caps) only when the server says the session is an admin's
/// (`ADMIN_SUBJECTS`, decision 2026-12-05-admin-usage-and-caps), Debug build or not: the server refuses anyone else.
enum SettingsSection: CaseIterable, Identifiable, Sendable {
    case appearance
    /// The signed-in email, signing out, deleting the account.
    case account
    /// Spend per device and the daily caps (`AdminModel`).
    case admin
    /// Which service answers (RouteStatusRow).
    case route
    case demoAnswers
    /// Token override (Debug only) and Remove All Games.
    case developer
    case answerEngine
    /// Which recognizer dictation uses (`VoiceEngine`).
    case voiceEngine

    var id: Self { self }

    var isDeveloperOnly: Bool { self != .appearance && self != .account && self != .admin }

    /// What Settings shows: everything for a developer (or any Debug build), else the sections for everyone; Admin
    /// only for an admin.
    static func visible(debugBuild: Bool = isDebugBuild, developer: Bool, admin: Bool = false) -> [SettingsSection] {
        allCases.filter { $0 == .admin ? admin : !$0.isDeveloperOnly || debugBuild || developer }
    }

    /// This build's sections for the flags the last session brought (`AppSettings.lastSessionDeveloper`,
    /// `lastSessionAdmin`).
    static func visible(for settings: any AppSettings) -> [SettingsSection] {
        visible(developer: settings.lastSessionDeveloper, admin: settings.lastSessionAdmin)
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
