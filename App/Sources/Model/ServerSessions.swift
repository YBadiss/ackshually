import Foundation
import Synchronization
import AckshuallyCore

/// The session token sources for the server, one per proof, kept for the app's lifetime so a session is reused
/// across questions and exchanged again only when it expires or the server refuses it (Core's
/// `SessionAuthenticator`). Owned by the credentials (`LiveCredentials`, `InMemoryCredentials`).
///
/// The last App Attest outcome is kept for Settings ("App Attest · device:…", or why it failed), and every
/// exchange's developer flag goes to `onDeveloper` (the app keeps it in its settings: which Settings sections show).
final class ServerSessions: Sendable {
    /// How the last App Attest exchange went, for Settings.
    enum AttestOutcome: Equatable, Sendable {
        case attested(subject: String)
        case failed(reason: String)
    }

    private let device: any AppAttestDevice
    private let keys: any AttestKeyStore
    private let urlSession: URLSession
    private let sources = Mutex<[AnswerRoute: SessionAuthenticator]>([:])
    /// A class, so the exchange closures can share it (a `Mutex` can't be captured).
    private final class OutcomeBox: Sendable { let value = Mutex<AttestOutcome?>(nil) }
    private let outcome = OutcomeBox()
    private let onDeveloper: @Sendable (Bool) -> Void

    init(device: any AppAttestDevice, keys: any AttestKeyStore, urlSession: URLSession = .shared,
         onDeveloper: @escaping @Sendable (Bool) -> Void = { _ in }) {
        self.device = device
        self.keys = keys
        self.urlSession = urlSession
        self.onDeveloper = onDeveloper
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
            return SessionAuthenticator { [onDeveloper] in
                let s = try await client.dev(token: token)
                onDeveloper(s.developer)
                return s
            }
        case .appAttest:
            let attest = AppAttestExchange(client: client, device: device, store: keys)
            return SessionAuthenticator { [outcome, onDeveloper] in
                do {
                    let s = try await attest.exchange()
                    outcome.value.withLock { $0 = .attested(subject: s.subject) }
                    onDeveloper(s.developer)
                    return s
                } catch {
                    // A rate limit or a network failure isn't attestation failing.
                    if Self.isAttestFailure(error) { outcome.value.withLock { $0 = .failed(reason: Self.reason(error)) } }
                    throw error
                }
            }
        }
    }

    static func isAttestFailure(_ error: Error) -> Bool {
        if error is URLError || error is CancellationError { return false }
        if let e = error as? ClaudeAPIError, e.status == 429 || e.status >= 500 { return false }
        return true
    }

    static func reason(_ error: Error) -> String {
        if let e = error as? ClaudeAPIError { return e.message ?? "HTTP \(e.status)" }
        return String(describing: error)
    }
}
