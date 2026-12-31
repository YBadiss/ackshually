import Foundation

/// The ackshually server (`Server/`), and for Debug builds a developer token (the simulator, UI tests).
/// Both come from build settings (`App/Config/Base.xcconfig`, the token from the git-ignored `Secrets.xcconfig`)
/// through Info.plist (`AckshuallyServerURL`, `AckshuallyDevToken`). Release builds carry no token (#7).
///
/// Debug builds only (UI tests): `-serverURL http://127.0.0.1:…` points at a local stub and `-devToken …`
/// replaces the built-in developer token with a fake one; `-isolatedCredentials YES` ignores the real one.
enum ServerConfig {
    static let urlKey = "AckshuallyServerURL"
    static let tokenKey = "AckshuallyDevToken"

    static var baseURL: URL {
        #if DEBUG
        if let s = UserDefaults.standard.string(forKey: "serverURL"), let u = URL(string: s), u.host() != nil { return u }
        #endif
        return builtInURL
    }

    /// Release builds need an account. Debug builds use a developer token unless `-requireAccount YES`.
    static var requiresAccount: Bool {
        #if DEBUG
        UserDefaults.standard.bool(forKey: "requireAccount")
        #else
        true
        #endif
    }

    /// The site beside the API: its pages for people.
    static var website: URL { URL(string: "/", relativeTo: baseURL)!.absoluteURL }

    static var host: String { baseURL.host() ?? baseURL.absoluteString }

    /// The developer token built into a Debug build; always nil in Release.
    static var devToken: String? {
        #if DEBUG
        let d = UserDefaults.standard
        if let t = d.string(forKey: "devToken") { return t.isEmpty ? nil : t }
        if d.bool(forKey: "isolatedCredentials") { return nil }
        return builtInToken
        #else
        return nil
        #endif
    }

    private static let builtInURL: URL = {
        guard let s = Bundle.main.object(forInfoDictionaryKey: urlKey) as? String,
              let u = URL(string: s), u.scheme == "https", u.host() != nil else {
            preconditionFailure("\(urlKey) in Info.plist must be an https URL (ACKSHUALLY_SERVER_URL build setting)")
        }
        return u
    }()

    #if DEBUG
    private static let builtInToken: String? = {
        let t = (Bundle.main.object(forInfoDictionaryKey: tokenKey) as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
        // An unset build setting can arrive literally as "$(ACKSHUALLY_DEV_TOKEN)".
        guard let t, !t.isEmpty, !t.hasPrefix("$(") else { return nil }
        return t
    }()
    #endif
}
