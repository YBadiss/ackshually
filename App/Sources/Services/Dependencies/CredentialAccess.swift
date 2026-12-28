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
}

/// The app's credentials: the account (`Accounts`, its sign-in in the Keychain), `CredentialStore`
/// (Keychain, bundled token) and `ServerConfig`.
struct LiveCredentials: CredentialAccess {
    let sessions: ServerSessions

    init(accounts: Accounts) { sessions = ServerSessions(accounts: accounts) }

    var route: AnswerRoute? { CredentialStore.route(account: sessions.accounts.account) }

    func auth(for route: AnswerRoute) -> any SessionTokenSource { sessions.source(for: route) }

    var status: RouteStatus {
        RouteStatus(active: CredentialStore.active(account: sessions.accounts.account), serverHost: ServerConfig.host,
                    tokenOverrideSaved: CredentialStore.saved(.tokenOverride) != nil)
    }

    func save(_ value: String?, for item: CredentialItem) { CredentialStore.save(value, item) }
}
