import Foundation
import AckshuallyCore

/// The account's library on the server. Live: `LiveLibraryRemote`; previews and tests: `ScriptedLibraryRemote`.
protocol LibraryRemote: Sendable {
    /// `games`: how many are on this device.
    func changes(since revision: Int, games: Int, account: String) async throws -> LibraryPage
    func send(_ changes: LibraryChanges, account: String) async throws -> LibraryChanges.Reply
}

/// Always with the account's own session, also in a Debug build that answers with a developer token.
struct LiveLibraryRemote: LibraryRemote {
    var sessions: ServerSessions
    var url: URL

    private func server(_ account: String) -> LibraryServer {
        LibraryServer(RulebookServer(baseURL: url, auth: sessions.source(for: .server(proof: .account(id: account), url: url))))
    }

    func changes(since revision: Int, games: Int, account: String) async throws -> LibraryPage {
        try await server(account).changes(since: revision, games: games)
    }

    func send(_ changes: LibraryChanges, account: String) async throws -> LibraryChanges.Reply { try await server(account).send(changes) }
}
