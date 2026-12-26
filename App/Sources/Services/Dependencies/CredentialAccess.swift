import Foundation
import AckshuallyCore

/// Where answers' credentials come from and where Settings saves them. Live: `LiveCredentials` (the account,
/// Keychain, bundled token); previews and tests: `InMemoryCredentials`.
protocol CredentialAccess: Sendable {
    /// The account or a token → the server, else nil (Settings opens on a real rulebook).
    var route: AnswerRoute? { get }
    /// The session token source for a route: one per proof, reused across questions (`ServerSessions`).
    func auth(for route: AnswerRoute) -> any SessionTokenSource
    /// What Settings shows.
    var status: RouteStatus { get }
    /// nil (or empty) removes the item.
    func save(_ value: String?, for item: CredentialItem)
}

extension CredentialAccess {
    /// The route's session source, when there is a route.
    var routeAuth: (route: AnswerRoute, auth: any SessionTokenSource)? {
        route.map { ($0, auth(for: $0)) }
    }

    /// Gets a session now (at launch), so the server's developer flag is up to date before Settings opens.
    /// Failures are left for the first question to report.
    func refreshSession() async {
        guard let auth = routeAuth?.auth else { return }
        _ = try? await auth.token()
    }
}

/// The app's credentials: the account (`Accounts`, its sign-in in the Keychain), `CredentialStore`
/// (Keychain, bundled token) and `ServerConfig`.
struct LiveCredentials: CredentialAccess {
    let sessions: ServerSessions

    /// Each exchange's developer and admin flags are kept in `settings` (`lastSessionDeveloper`, `lastSessionAdmin`).
    init(accounts: Accounts, settings: any AppSettings) {
        sessions = ServerSessions(accounts: accounts, onSession: { settings.keep($0) })
    }

    var route: AnswerRoute? { CredentialStore.route(account: sessions.accounts.account) }

    func auth(for route: AnswerRoute) -> any SessionTokenSource { sessions.source(for: route) }

    var status: RouteStatus {
        RouteStatus(active: CredentialStore.active(account: sessions.accounts.account), serverHost: ServerConfig.host,
                    tokenOverrideSaved: CredentialStore.saved(.tokenOverride) != nil)
    }

    func save(_ value: String?, for item: CredentialItem) { CredentialStore.save(value, item) }
}
