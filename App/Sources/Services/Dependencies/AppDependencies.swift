import SwiftUI
import AckshuallyCore

/// Everything the app reads from outside itself, created once in `AckshuallyApp` (`.live`) and handed to the
/// models by initialiser and to the few glue views (Settings) through the environment. Previews and unit tests
/// use in-memory versions (`AppDependencies.preview`, `InMemory…`), so no Keychain, UserDefaults or files.
struct AppDependencies: Sendable {
    var credentials: any CredentialAccess
    /// The account this device is signed in to; `credentials` use it.
    var accounts: Accounts
    /// The app asks to sign in at launch (`AccountModel.isRequired`).
    var requiresAccount: Bool
    var settings: any AppSettings
    var library: any LibraryStorage
    /// The account's library on the server.
    var remote: any LibraryRemote
    var providers: any AnswerProviderFactory
    /// Which game each picked rulebook belongs to (S14).
    var suggestions: any RulebookSuggestions
    /// Books on the server: upload, OCR progress, the OCR'd copy (#56).
    var preparation: any BookPreparation
    /// Rulebook PDFs from a link (Search the Web, Paste a Link), downloaded on the device.
    var downloads: any PDFDownloading
    /// Spend per device and the daily caps, for an admin's Settings.
    var admin: any UsageAdministration
    /// Inviting people from Settings.
    var inviting: any Inviting
    /// The policy's page.
    var privacyPolicy: URL

    /// The Settings sections this user sees (all of them in Debug builds or for a developer session).
    var settingsSections: [SettingsSection] { SettingsSection.visible(for: settings) }

    static func live() -> AppDependencies {
        let settings = UserDefaultsSettings()
        CredentialStore.resetIsolatedIfRequested()
        let accounts = Accounts(client: AuthClient(baseURL: ServerConfig.baseURL), storage: KeychainAccountStorage())
        let credentials = LiveCredentials(accounts: accounts, settings: settings)
        return AppDependencies(credentials: credentials, accounts: accounts, requiresAccount: ServerConfig.requiresAccount, settings: settings, library: FileLibraryStorage(),
                               remote: LiveLibraryRemote(sessions: credentials.sessions, url: ServerConfig.baseURL),
                               providers: LiveAnswerProviders(credentials: credentials, settings: settings),
                               suggestions: LiveRulebookSuggestions(credentials: credentials),
                               preparation: LiveBookPreparation(credentials: credentials),
                               downloads: URLSessionPDFDownloader(),
                               admin: LiveUsageAdministration(credentials: credentials),
                               inviting: LiveInviting(sessions: credentials.sessions, url: ServerConfig.baseURL),
                               privacyPolicy: ServerConfig.baseURL.appending(path: "privacy"))
    }
}

extension EnvironmentValues {
    /// Defaults to the in-memory preview set (a stable instance), so a preview never touches the Keychain.
    @Entry var dependencies: AppDependencies = AppDependencies.preview
}
