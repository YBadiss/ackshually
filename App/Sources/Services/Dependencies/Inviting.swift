import Foundation
import AckshuallyCore

/// Inviting people to the app by email. Live: `LiveInviting`; previews and tests: `ScriptedInviting`.
protocol Inviting: Sendable {
    func list(account: String) async throws -> Invites
    func invite(_ email: String, account: String) async throws -> Invites
}

/// Always with the account's own session, like `LiveLibraryRemote`.
struct LiveInviting: Inviting {
    var sessions: ServerSessions
    var url: URL

    private func server(_ account: String) -> InviteServer {
        InviteServer(RulebookServer(baseURL: url, auth: sessions.source(for: .server(proof: .account(id: account), url: url))))
    }

    func list(account: String) async throws -> Invites { try await server(account).list() }

    /// The email is in the app's language.
    func invite(_ email: String, account: String) async throws -> Invites {
        try await server(account).invite(email, language: Bundle.main.preferredLocalizations.first)
    }
}
