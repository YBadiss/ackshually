import Foundation

/// Where answers' credentials come from, in order (`AnswerRoute.resolve`):
/// 1. App Attest, on a device that supports it (not the simulator): nothing to enter, nothing bundled;
/// 2. the app token bundled with the build (`ServerConfig.bundledToken`): during the rollout (#7) also App
///    Attest's fallback;
/// 3. a developer token override saved in Settings → Developer (Keychain).
/// Tokens are exchanged for a session at `/v1/auth/dev`. Answers always go through the server: there is no
/// direct-to-Anthropic mode (run the server locally to test against it: `-serverURL`, `-appToken`).
///
/// Launch arguments: `-noKey YES` ignores all of them (the no-credential paths stay testable on any build).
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

    static func active(attestSupported: Bool) -> ActiveCredential {
        if ignoresAll { return .none }
        if attestSupported { return .appAttest }
        if ServerConfig.bundledToken != nil { return .bundledToken }
        if saved(.tokenOverride) != nil { return .tokenOverride }
        return .none
    }

    /// App Attest or a token → the server, else nil (Settings opens on a real rulebook).
    static func route(attestSupported: Bool) -> AnswerRoute? {
        if ignoresAll { return nil }
        return AnswerRoute.resolve(attestSupported: attestSupported, bundledToken: ServerConfig.bundledToken,
                                   tokenOverride: saved(.tokenOverride), serverURL: ServerConfig.baseURL)
    }

    /// The App Attest key's state (`KeychainAttestKeyStore`), JSON.
    static var attestKey: String? {
        get { Keychain.get(account("app-attest-key")) }
        set { Keychain.set(newValue, for: account("app-attest-key")) }
    }

    private static var ignoresAll: Bool { UserDefaults.standard.bool(forKey: "noKey") }

    private static var isolated: Bool {
        #if DEBUG
        UserDefaults.standard.bool(forKey: "isolatedCredentials")
        #else
        false
        #endif
    }

    private static func account(_ item: Item) -> String { account(item.rawValue) }
    private static func account(_ name: String) -> String { isolated ? "uitest.\(name)" : name }

    /// UI tests: start every launch with nothing saved (only the isolated accounts are touched).
    static func resetIsolatedIfRequested() {
        guard isolated else { return }
        for item in Item.allCases { Keychain.set(nil, for: account(item)) }
        Keychain.set(nil, for: account("app-attest-key"))
    }
}
