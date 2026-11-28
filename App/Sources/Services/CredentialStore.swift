import Foundation

/// Where answers' credentials come from, in order:
/// 1. the app token bundled with the build (`ServerConfig.bundledToken`): the default, nothing to enter;
/// 2. a developer token override saved in Settings → Developer (Keychain).
/// Answers always go through the server: there is no direct-to-Anthropic mode (run the server locally to test
/// against it: `-serverURL`, `-appToken`).
///
/// Launch arguments: `-noKey YES` ignores both (the no-credential paths stay testable on any build).
/// Debug builds: `-isolatedCredentials YES` (UI tests) keeps Keychain items under separate account names,
/// emptied at launch, and ignores the real bundled token.
///
/// Only `LiveCredentials` (the app's `CredentialAccess`) and `LaunchOptions` use it; models and views get
/// credentials through `AppDependencies`.
enum CredentialStore {
    typealias Item = CredentialItem

    static func saved(_ item: Item) -> String? { Keychain.get(account(item)) }

    static func save(_ value: String?, _ item: Item) {
        Keychain.set(value?.trimmingCharacters(in: .whitespacesAndNewlines), for: account(item))
    }

    static var active: ActiveCredential {
        if ignoresAll { return .none }
        if ServerConfig.bundledToken != nil { return .bundledToken }
        if saved(.tokenOverride) != nil { return .tokenOverride }
        return .none
    }

    /// A token → the server, else nil (Settings opens on a real rulebook).
    static var route: AnswerRoute? {
        if ignoresAll { return nil }
        return AnswerRoute.resolve(bundledToken: ServerConfig.bundledToken, tokenOverride: saved(.tokenOverride),
                                   serverURL: ServerConfig.baseURL)
    }

    private static var ignoresAll: Bool { UserDefaults.standard.bool(forKey: "noKey") }

    private static var isolated: Bool {
        #if DEBUG
        UserDefaults.standard.bool(forKey: "isolatedCredentials")
        #else
        false
        #endif
    }

    private static func account(_ item: Item) -> String { isolated ? "uitest.\(item.rawValue)" : item.rawValue }

    /// UI tests: start every launch with nothing saved (only the isolated accounts are touched).
    static func resetIsolatedIfRequested() {
        guard isolated else { return }
        for item in Item.allCases { Keychain.set(nil, for: account(item)) }
    }
}
