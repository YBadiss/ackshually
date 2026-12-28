import Foundation
import Synchronization
import AckshuallyCore

/// The session token sources for the server, one per proof, kept for the app's lifetime so a session is reused
/// across questions and exchanged again only when it expires or the server refuses it (Core's
/// `SessionAuthenticator`). Owned by the credentials (`LiveCredentials`, `InMemoryCredentials`).
final class ServerSessions: Sendable {
    let accounts: Accounts
    private let urlSession: URLSession
    private let sources = Mutex<[AnswerRoute: SessionAuthenticator]>([:])

    init(accounts: Accounts, urlSession: URLSession = .shared) {
        self.accounts = accounts
        self.urlSession = urlSession
    }

    func source(for route: AnswerRoute) -> any SessionTokenSource {
        sources.withLock { all in
            if let s = all[route] { return s }
            let s = makeSource(route)
            all[route] = s
            return s
        }
    }

    private func makeSource(_ route: AnswerRoute) -> SessionAuthenticator {
        switch route.proof {
        case .account:
            return SessionAuthenticator { [accounts] in try await accounts.session() }
        case .token(let token):
            let client = AuthClient(baseURL: route.url, session: urlSession)
            return SessionAuthenticator { try await client.dev(token: token) }
        }
    }
}
