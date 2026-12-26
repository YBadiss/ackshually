import Foundation
import Observation
import AckshuallyCore

/// Signing in and the account's settings. The app shows the sign-in screen while `mustSignIn`.
@MainActor
@Observable
final class AccountModel {
    private(set) var content: AccountContent
    /// Release builds need an account. Debug builds can use a developer token (simulator, UI tests) and sign in from Settings.
    let isRequired: Bool

    @ObservationIgnored private let accounts: Accounts
    @ObservationIgnored private let credentials: any CredentialAccess
    @ObservationIgnored private let settings: any AppSettings
    /// What the emailed code goes with.
    @ObservationIgnored private var request: String?

    init(accounts: Accounts, credentials: any CredentialAccess, settings: any AppSettings, isRequired: Bool) {
        self.accounts = accounts
        self.credentials = credentials
        self.settings = settings
        self.isRequired = isRequired
        content = AccountContent(account: accounts.account)
    }

    convenience init(dependencies d: AppDependencies) {
        self.init(accounts: d.accounts, credentials: d.credentials, settings: d.settings, isRequired: d.requiresAccount)
    }

    var mustSignIn: Bool { isRequired && content.account == nil }

    /// Follows the account for as long as the app runs; the server can end the sign-in at any time.
    func follow() async {
        for await account in accounts.changes { update(account) }
    }

    private func update(_ account: Account?) {
        guard account != content.account else { return }
        content = AccountContent(account: account)
        request = nil
        if account == nil {
            settings.lastSessionDeveloper = false
            settings.lastSessionAdmin = false
        }
    }

    func sendCode(to email: String) async {
        let email = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !email.isEmpty else { return }
        await run {
            self.request = try await self.accounts.requestCode(email: email)
            self.content.codeSentTo = email
        }
    }

    func signIn(code: String) async {
        guard let request else { return }
        await run {
            try await self.accounts.signIn(request: request, code: code)
            self.update(self.accounts.account)
            // Who this is on the server (admin, developer): Settings' sections.
            await self.credentials.refreshSession()
        }
    }

    func changeEmail() {
        request = nil
        content.codeSentTo = nil
        content.error = nil
    }

    func signOut(everywhere: Bool) async {
        await run {
            try await self.accounts.signOut(everywhere: everywhere)
            self.update(self.accounts.account)
        }
    }

    func delete() async {
        await run {
            try await self.accounts.delete()
            self.update(self.accounts.account)
        }
    }

    private func run(_ work: () async throws -> Void) async {
        guard !content.isWorking else { return }
        content.isWorking = true
        content.error = nil
        do {
            try await work()
        } catch {
            content.error = Self.text(error)
        }
        content.isWorking = false
    }

    static func text(_ error: Error) -> String {
        guard let e = error as? ClaudeAPIError else {
            return String(localized: "Couldn't reach the server. Check your connection and try again.", comment: "Signing in, the account: no network")
        }
        switch e.code {
        case "invalid_email": return String(localized: "That doesn't look like an email address.", comment: "Signing in")
        case "wrong_code": return String(localized: "Wrong or expired code. Check the latest email, or send a new code.", comment: "Signing in")
        case "too_many_codes": return String(localized: "Too many codes for this email. Try again in \(e.param("minutes") ?? 60) minutes.", comment: "Signing in: minutes to wait")
        case "signed_out": return String(localized: "You were signed out. Sign in again.", comment: "The account: the sign-in ended")
        default: return String(localized: "Something went wrong on the server. Try again in a moment.", comment: "Signing in, the account")
        }
    }
}
