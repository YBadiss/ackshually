import Foundation
import AckshuallyCore

/// Finding a game's rulebooks on the web, through the server (Add a Game, S14). Live: `RulebookServer` with the
/// credentials' route; previews and tests: `ScriptedFinder`.
protocol RulebookFinding: Sendable {
    /// Each rulebook as it's ready, in the player's `language`.
    func find(_ game: String, language: String) -> AsyncThrowingStream<FoundRulebook, Error>
    /// A picture of its first page: for a row, or `large` to read it.
    func page(id: String, large: Bool) async throws -> Data
    /// The PDF, kept on the server too; and its language when the server knows it.
    func take(id: String) async throws -> (pdf: Data, language: String?)
}

struct LiveRulebookFinder: RulebookFinding {
    var credentials: any CredentialAccess

    private func server() throws -> RulebookServer {
        guard let (route, auth) = credentials.routeAuth else { throw URLError(.userAuthenticationRequired) }
        return RulebookServer(baseURL: route.url, auth: auth)
    }

    func find(_ game: String, language: String) -> AsyncThrowingStream<FoundRulebook, Error> {
        do { return try server().find(game, language: language) } catch { return AsyncThrowingStream { $0.finish(throwing: error) } }
    }

    func page(id: String, large: Bool) async throws -> Data { try await server().foundPage(id: id, large: large) }

    func take(id: String) async throws -> (pdf: Data, language: String?) {
        let server = try server()
        async let pdf = server.foundPDF(id: id)
        async let language = server.keepFound(id: id)
        return try await (pdf, language)
    }
}
