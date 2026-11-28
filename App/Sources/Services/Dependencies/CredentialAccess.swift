import Foundation
import AckshuallyCore

/// Where answers' credentials come from and where Settings saves them. Live: `LiveCredentials` (App Attest,
/// Keychain, bundled token); previews and tests: `InMemoryCredentials`.
protocol CredentialAccess: Sendable {
    /// App Attest or a token → the server, else nil (Settings opens on a real rulebook).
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

/// The app's credentials: App Attest (`LiveAppAttestDevice`, key state in the Keychain), `CredentialStore`
/// (Keychain, bundled token) and `ServerConfig`.
struct LiveCredentials: CredentialAccess {
    let sessions = ServerSessions(device: LiveAppAttestDevice(), keys: KeychainAttestKeyStore())

    var route: AnswerRoute? { CredentialStore.route(attestSupported: sessions.attestSupported) }

    func auth(for route: AnswerRoute) -> any SessionTokenSource { sessions.source(for: route) }

    var status: RouteStatus {
        RouteStatus(active: CredentialStore.active(attestSupported: sessions.attestSupported), serverHost: ServerConfig.host,
                    tokenOverrideSaved: CredentialStore.saved(.tokenOverride) != nil, attest: sessions.lastAttestOutcome)
    }

    func save(_ value: String?, for item: CredentialItem) { CredentialStore.save(value, item) }
}
