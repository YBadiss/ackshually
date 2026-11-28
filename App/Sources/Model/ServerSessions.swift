import Foundation
import Synchronization
import AckshuallyCore

/// The session token sources for the server, one per proof, kept for the app's lifetime so a session is reused
/// across questions and exchanged again only when it expires or the server refuses it (Core's
/// `SessionAuthenticator`). Owned by the credentials (`LiveCredentials`, `InMemoryCredentials`).
///
/// App Attest during the rollout (#7): when attestation fails and the build has a bundled token, the token is
/// exchanged instead and the reason is kept for Settings, so the owner can tell whether attestation works.
final class ServerSessions: Sendable {
    /// How the last App Attest exchange went, for Settings.
    enum AttestOutcome: Equatable, Sendable {
        case attested(subject: String)
        case fellBack(reason: String)
    }

    private let device: any AppAttestDevice
    private let keys: any AttestKeyStore
    private let urlSession: URLSession
    private let sources = Mutex<[AnswerRoute: SessionAuthenticator]>([:])
    /// A class, so the exchange closures can share it (a `Mutex` can't be captured).
    private final class OutcomeBox: Sendable { let value = Mutex<AttestOutcome?>(nil) }
    private let outcome = OutcomeBox()

    init(device: any AppAttestDevice, keys: any AttestKeyStore, urlSession: URLSession = .shared) {
        self.device = device
        self.keys = keys
        self.urlSession = urlSession
    }

    var attestSupported: Bool { device.isSupported }
    var lastAttestOutcome: AttestOutcome? { outcome.value.withLock { $0 } }

    func source(for route: AnswerRoute) -> any SessionTokenSource {
        sources.withLock { all in
            if let s = all[route] { return s }
            let s = makeSource(route)
            all[route] = s
            return s
        }
    }

    private func makeSource(_ route: AnswerRoute) -> SessionAuthenticator {
        let client = AuthClient(baseURL: route.url, session: urlSession)
        switch route.proof {
        case .token(let token):
            return SessionAuthenticator { try await client.dev(token: token) }
        case .appAttest(let fallback):
            let attest = AppAttestExchange(client: client, device: device, store: keys)
            return SessionAuthenticator { [outcome] in
                do {
                    let s = try await attest.exchange()
                    outcome.value.withLock { $0 = .attested(subject: s.subject) }
                    return s
                } catch {
                    // A rate limit or a network failure isn't attestation failing: the caller sees it.
                    guard let fallback, Self.fallsBack(after: error) else { throw error }
                    outcome.value.withLock { $0 = .fellBack(reason: Self.reason(error)) }
                    return try await client.dev(token: fallback)
                }
            }
        }
    }

    static func fallsBack(after error: Error) -> Bool {
        if error is URLError || error is CancellationError { return false }
        if let e = error as? ClaudeAPIError, e.status == 429 || e.status >= 500 { return false }
        return true
    }

    static func reason(_ error: Error) -> String {
        if let e = error as? ClaudeAPIError { return e.message ?? "HTTP \(e.status)" }
        return String(describing: error)
    }
}
