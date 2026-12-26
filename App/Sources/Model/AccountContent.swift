import Foundation
import AckshuallyCore

/// What the sign-in and account views show (`AccountModel`'s state as plain values).
struct AccountContent: Equatable {
    var account: Account?
    /// The email a code was sent to: the code step.
    var codeSentTo: String?
    var isWorking = false
    var error: String?
}

/// What they can do.
struct AccountActions {
    var sendCode: (String) async -> Void = { _ in }
    var signIn: (String) async -> Void = { _ in }
    var changeEmail: () -> Void = {}
    /// true: on every device.
    var signOut: (Bool) async -> Void = { _ in }
    var delete: () async -> Void = {}
}

extension AccountActions {
    @MainActor init(_ model: AccountModel) {
        self.init(sendCode: { await model.sendCode(to: $0) }, signIn: { await model.signIn(code: $0) },
                  changeEmail: { model.changeEmail() }, signOut: { await model.signOut(everywhere: $0) },
                  delete: { await model.delete() })
    }
}
