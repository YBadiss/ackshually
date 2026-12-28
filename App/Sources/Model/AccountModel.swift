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
    /// The library, sent before signing out and gone from the device after.
    @ObservationIgnored private let sync: SyncModel?
    /// What the emailed code goes with.
    @ObservationIgnored private var request: String?

    init(accounts: Accounts, credentials: any CredentialAccess, settings: any AppSettings, isRequired: Bool, sync: SyncModel? = nil) {
        self.accounts = accounts
        self.credentials = credentials
        self.settings = settings
        self.isRequired = isRequired
        self.sync = sync
        content = AccountContent(account: accounts.account)
    }

    convenience init(dependencies d: AppDependencies, sync: SyncModel? = nil) {
        self.init(accounts: d.accounts, credentials: d.credentials, settings: d.settings, isRequired: d.requiresAccount, sync: sync)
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
        if account == nil { settings.lastSessionAdmin = false }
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
        await signIn { try await self.accounts.signIn(request: request, code: code) }
    }

    /// Opened from the website. Someone already signed in here stays who they are.
    func signIn(pass: String) async {
        guard content.account == nil else { return }
        await signIn { try await self.accounts.signIn(pass: pass) }
    }

    private func signIn(_ how: () async throws -> Void) async {
        await run {
            try await how()
            self.update(self.accounts.account)
            // Who this is on the server (an admin or not): Settings' sections.
            await self.credentials.refreshSession()
        }
    }

    func changeEmail() {
        request = nil
        content.codeSentTo = nil
        content.error = nil
    }

    /// The account's games leave the device, once everything is in the account. If something can't be sent, asks first.
    func signOut(_ how: AccountContent.SignOut, losingChanges: Bool = false) async {
        content.signOutLosesChanges = nil
        await run {
            if !losingChanges, let sync = self.sync, !(await sync.finish()) {
                self.content.signOutLosesChanges = how
                return
            }
            try await self.accounts.signOut(everywhere: how == .everywhere)
            await self.sync?.signedOut()
            self.update(self.accounts.account)
        }
    }

    func delete() async {
        await run {
            try await self.accounts.delete()
            await self.sync?.accountDeleted()
            self.update(self.accounts.account)
        }
    }

    func keepSignedIn() { content.signOutLosesChanges = nil }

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
        case "pass_gone": return String(localized: "This link was already used, or is too old. Go back to the website and open the app again, or sign in here.", comment: "Signing in from the website's Open ackshually button")
        case "too_many_codes": return String(localized: "Too many codes for this email. Try again in \(e.param("minutes") ?? 60) minutes.", comment: "Signing in: minutes to wait")
        case "signed_out": return String(localized: "You were signed out. Sign in again.", comment: "The account: the sign-in ended")
        default: return String(localized: "Something went wrong on the server. Try again in a moment.", comment: "Signing in, the account")
        }
    }
}
