import Foundation
import AckshuallyCore

/// Find Online (#57): the server searches the web for a game's official rulebooks, and downloads the ones the user
/// ticks. Live: `RulebookServer` with the credentials' route; previews and tests: `ScriptedFinder`.
protocol RulebookFinding: Sendable {
    /// False without a server route: Find Online is disabled.
    var isAvailable: Bool { get }
    func search(_ query: String) -> AsyncThrowingStream<FindEvent, Error>
    /// One ticked row, downloaded by the server; `progress` gets 0…1.
    func fetch(_ row: FoundRulebook, game: String?, progress: @escaping @Sendable (Double) -> Void) async throws -> FetchedRulebook
}

struct LiveRulebookFinder: RulebookFinding {
    var credentials: any CredentialAccess

    private var server: RulebookServer? {
        guard let (route, auth) = credentials.routeAuth else { return nil }
        return RulebookServer(baseURL: route.url, auth: auth)
    }

    var isAvailable: Bool { credentials.route != nil }

    func search(_ query: String) -> AsyncThrowingStream<FindEvent, Error> {
        guard let server else { return AsyncThrowingStream { $0.finish(throwing: CancellationError()) } }
        return server.search(query)
    }

    func fetch(_ row: FoundRulebook, game: String?, progress: @escaping @Sendable (Double) -> Void) async throws -> FetchedRulebook {
        guard let server else { throw CancellationError() }
        return try await server.fetch(row, game: game, progress: progress)
    }
}
