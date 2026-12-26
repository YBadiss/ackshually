import Foundation
import Synchronization
import AckshuallyCore

/// The session token sources for the server, one per proof, kept for the app's lifetime so a session is reused
/// across questions and exchanged again only when it expires or the server refuses it (Core's
/// `SessionAuthenticator`). Owned by the credentials (`LiveCredentials`, `InMemoryCredentials`).
///
/// Every exchange's session goes to `onSession` (the app keeps its developer and admin flags in its settings: which
/// Settings sections show).
final class ServerSessions: Sendable {
    let accounts: Accounts
    private let urlSession: URLSession
    private let sources = Mutex<[AnswerRoute: SessionAuthenticator]>([:])
    private let onSession: @Sendable (Session) -> Void

    init(accounts: Accounts, urlSession: URLSession = .shared, onSession: @escaping @Sendable (Session) -> Void = { _ in }) {
        self.accounts = accounts
        self.urlSession = urlSession
        self.onSession = onSession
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
            return SessionAuthenticator { [accounts, onSession] in
                let s = try await accounts.session()
                onSession(s)
                return s
            }
        case .token(let token):
            let client = AuthClient(baseURL: route.url, session: urlSession)
            return SessionAuthenticator { [onSession] in
                let s = try await client.dev(token: token)
                onSession(s)
                return s
            }
        }
    }
}
