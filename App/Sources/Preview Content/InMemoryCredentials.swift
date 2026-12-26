import Foundation
import Synchronization
import AckshuallyCore

/// Credentials kept in memory (previews, unit tests): an account or a developer token if given, and
/// what Settings saves.
final class InMemoryCredentials: CredentialAccess {
    private let saved = Mutex<[CredentialItem: String]>([:])
    let devToken: String?
    let serverURL: URL
    let sessions: ServerSessions

    init(devToken: String? = nil, serverURL: URL = URL(string: "https://ackshually.badyass.xyz")!,
         signedIn: SignedIn? = nil, urlSession: URLSession = .shared,
         settings: (any AppSettings)? = nil) {
        self.devToken = devToken
        self.serverURL = serverURL
        sessions = ServerSessions(accounts: Accounts(client: AuthClient(baseURL: serverURL, session: urlSession), storage: InMemoryAccountStorage(signedIn)),
                                  urlSession: urlSession, onSession: { settings?.keep($0) })
    }

    var route: AnswerRoute? {
        let s = saved.withLock { $0 }
        return AnswerRoute.resolve(accountID: sessions.accounts.account?.id, devToken: devToken,
                                   tokenOverride: s[.tokenOverride], serverURL: serverURL)
    }

    func auth(for route: AnswerRoute) -> any SessionTokenSource { sessions.source(for: route) }

    var status: RouteStatus {
        let s = saved.withLock { $0 }
        let active: ActiveCredential = sessions.accounts.account != nil ? .account
            : devToken != nil ? .devToken
            : s[.tokenOverride] != nil ? .tokenOverride : .none
        return RouteStatus(active: active, serverHost: serverURL.host() ?? "", tokenOverrideSaved: s[.tokenOverride] != nil)
    }

    func save(_ value: String?, for item: CredentialItem) {
        let v = value?.trimmingCharacters(in: .whitespacesAndNewlines)
        saved.withLock { $0[item] = (v?.isEmpty ?? true) ? nil : v }
    }
}

/// The sign-in in memory.
final class InMemoryAccountStorage: AccountStorage {
    private let state: Mutex<SignedIn?>
    init(_ signedIn: SignedIn? = nil) { state = Mutex(signedIn) }
    func load() -> SignedIn? { state.withLock { $0 } }
    func save(_ signedIn: SignedIn?) { state.withLock { $0 = signedIn } }
}
