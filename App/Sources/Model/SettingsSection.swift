import Foundation

/// The sections Settings can show, and who sees which (decision 2026-12-26-simpler-settings): Appearance and Account for
/// everyone, the rest only in Debug builds. Admin is on the website (decision 2026-12-28-admin-on-the-web).
enum SettingsSection: CaseIterable, Identifiable, Sendable {
    case appearance
    /// The signed-in email, signing out, deleting the account, inviting people.
    case account
    /// Which service answers (RouteStatusRow). Debug builds.
    case route
    /// Token override. Debug builds.
    case developer

    var id: Self { self }

    static func visible(debugBuild: Bool = isDebugBuild) -> [SettingsSection] {
        allCases.filter {
            switch $0 {
            case .appearance, .account: true
            case .route, .developer: debugBuild
            }
        }
    }

    static var isDebugBuild: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }
}
