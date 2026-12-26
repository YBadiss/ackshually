import Foundation

/// The sections Settings can show, and who sees which (decision 2026-12-26-simpler-settings): Appearance and Account for
/// everyone; Admin (spend per person, daily caps) only when the server says the session is an admin's, Debug build or
/// not: the server refuses anyone else. The rest only in Debug builds.
enum SettingsSection: CaseIterable, Identifiable, Sendable {
    case appearance
    /// The signed-in email, signing out, deleting the account, inviting people.
    case account
    /// Spend per person and the daily caps (`AdminModel`).
    case admin
    /// Which service answers (RouteStatusRow). Debug builds.
    case route
    /// Token override. Debug builds.
    case developer

    var id: Self { self }

    static func visible(debugBuild: Bool = isDebugBuild, admin: Bool) -> [SettingsSection] {
        allCases.filter {
            switch $0 {
            case .appearance, .account: true
            case .admin: admin
            case .route, .developer: debugBuild
            }
        }
    }

    /// This build's sections for the flag the last session brought (`AppSettings.lastSessionAdmin`).
    static func visible(for settings: any AppSettings) -> [SettingsSection] { visible(admin: settings.lastSessionAdmin) }

    static var isDebugBuild: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }
}
