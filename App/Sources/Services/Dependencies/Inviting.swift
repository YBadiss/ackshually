import Foundation
import AckshuallyCore

/// Invitation links; each answers the list after it. Live: `LiveInviting`; previews and tests: `ScriptedInviting`.
protocol Inviting: Sendable {
    func list(account: String) async throws -> InviteLinks
    func make(account: String) async throws -> InviteLinks
    func cancel(_ id: String, account: String) async throws -> InviteLinks
}

/// Always with the account's own session, like `LiveLibraryRemote`.
struct LiveInviting: Inviting {
    var sessions: ServerSessions
    var url: URL

    private func server(_ account: String) -> InviteServer {
        InviteServer(RulebookServer(baseURL: url, auth: sessions.source(for: .server(proof: .account(id: account), url: url))))
    }

    func list(account: String) async throws -> InviteLinks { try await server(account).list() }
    func make(account: String) async throws -> InviteLinks { try await server(account).make() }
    func cancel(_ id: String, account: String) async throws -> InviteLinks { try await server(account).cancel(id) }
}
