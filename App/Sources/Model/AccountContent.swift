import Foundation
import AckshuallyCore

/// What the sign-in and account views show (`AccountModel`'s state as plain values).
struct AccountContent: Equatable {
    var account: Account?
    /// The email a code was sent to: the code step.
    var codeSentTo: String?
    var isWorking = false
    var error: String?
    /// Whether this device's library is in the account (nil: not shown).
    var library: SyncModel.Status?
    /// Signing out would lose changes that couldn't be sent: asked again.
    var signOutLosesChanges: SignOut?

    enum SignOut: Equatable { case here, everywhere }
}

/// What they can do.
struct AccountActions {
    var sendCode: (String) async -> Void = { _ in }
    var signIn: (String) async -> Void = { _ in }
    var changeEmail: () -> Void = {}
    /// `losingChanges`: also when something couldn't be sent.
    var signOut: (AccountContent.SignOut, _ losingChanges: Bool) async -> Void = { _, _ in }
    var keepSignedIn: () -> Void = {}
    var delete: () async -> Void = {}
}

extension AccountActions {
    @MainActor init(_ model: AccountModel) {
        self.init(sendCode: { await model.sendCode(to: $0) }, signIn: { await model.signIn(code: $0) },
                  changeEmail: { model.changeEmail() }, signOut: { await model.signOut($0, losingChanges: $1) },
                  keepSignedIn: { model.keepSignedIn() },
                  delete: { await model.delete() })
    }
}
