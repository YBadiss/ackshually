import Foundation
import AckshuallyCore

/// Find Online (#57, S15): the server searches the web for a game's official rulebooks, then processes each one the user
/// ticked (download, shrink, read, sort) and keeps it. Live: `RulebookServer` with the credentials' route; previews and
/// tests: `ScriptedFinder`.
protocol RulebookFinding: Sendable {
    /// False without a server route: Find Online is disabled.
    var isAvailable: Bool { get }
    /// `language`: ISO 639-1, the players' language (#102): its books first.
    func search(_ query: String, language: String) -> AsyncThrowingStream<FindEvent, Error>
    /// One ticked row through the server's steps, as they happen; throws `ImportFailure`.
    func importBook(_ row: FoundRulebook, game: String?) -> AsyncThrowingStream<ImportEvent, Error>
    /// The processed book's bytes (after `ready`), for the library.
    func pdf(id: String) async throws -> Data
}

struct LiveRulebookFinder: RulebookFinding {
    var credentials: any CredentialAccess

    private var server: RulebookServer? {
        guard let (route, auth) = credentials.routeAuth else { return nil }
        return RulebookServer(baseURL: route.url, auth: auth)
    }

    var isAvailable: Bool { credentials.route != nil }

    func search(_ query: String, language: String) -> AsyncThrowingStream<FindEvent, Error> {
        guard let server else { return AsyncThrowingStream { $0.finish(throwing: CancellationError()) } }
        return server.search(query, language: language)
    }

    func importBook(_ row: FoundRulebook, game: String?) -> AsyncThrowingStream<ImportEvent, Error> {
        guard let server else { return AsyncThrowingStream { $0.finish(throwing: CancellationError()) } }
        return server.importBook(row, game: game)
    }

    func pdf(id: String) async throws -> Data {
        guard let server else { throw CancellationError() }
        return try await server.copy(id: id)
    }
}
