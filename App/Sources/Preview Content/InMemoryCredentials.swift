import Foundation
import Synchronization
import AckshuallyCore

/// Credentials kept in memory (previews, unit tests): a developer token if given, what Settings saves, and App
/// Attest when given a device (none by default, like the simulator).
final class InMemoryCredentials: CredentialAccess {
    private let saved = Mutex<[CredentialItem: String]>([:])
    let devToken: String?
    let serverURL: URL
    let sessions: ServerSessions

    init(devToken: String? = nil, serverURL: URL = URL(string: "https://ackshually.badyass.xyz")!,
         attest: any AppAttestDevice = UnsupportedAttestDevice(), urlSession: URLSession = .shared,
         settings: (any AppSettings)? = nil) {
        self.devToken = devToken
        self.serverURL = serverURL
        sessions = ServerSessions(device: attest, keys: InMemoryAttestKeyStore(), urlSession: urlSession,
                                  onDeveloper: { settings?.lastSessionDeveloper = $0 })
    }

    var route: AnswerRoute? {
        let s = saved.withLock { $0 }
        return AnswerRoute.resolve(attestSupported: sessions.attestSupported, devToken: devToken,
                                   tokenOverride: s[.tokenOverride], serverURL: serverURL)
    }

    func auth(for route: AnswerRoute) -> any SessionTokenSource { sessions.source(for: route) }

    var status: RouteStatus {
        let s = saved.withLock { $0 }
        let active: ActiveCredential = sessions.attestSupported ? .appAttest
            : devToken != nil ? .devToken
            : s[.tokenOverride] != nil ? .tokenOverride : .none
        return RouteStatus(active: active, serverHost: serverURL.host() ?? "", tokenOverrideSaved: s[.tokenOverride] != nil,
                           attest: sessions.lastAttestOutcome)
    }

    func save(_ value: String?, for item: CredentialItem) {
        let v = value?.trimmingCharacters(in: .whitespacesAndNewlines)
        saved.withLock { $0[item] = (v?.isEmpty ?? true) ? nil : v }
    }
}

/// The App Attest key state in memory.
final class InMemoryAttestKeyStore: AttestKeyStore {
    private let state = Mutex<AttestKeyState?>(nil)
    func load() -> AttestKeyState? { state.withLock { $0 } }
    func save(_ state: AttestKeyState?) { self.state.withLock { $0 = state } }
}
