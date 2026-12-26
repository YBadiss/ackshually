import SwiftUI

/// Sign in, second step: the code from the email. iOS can suggest it above the keyboard, and the sixth digit sends it.
struct CodeStep: View {
    var email: String
    var isWorking: Bool
    var error: String?
    var onSubmit: (String) async -> Void
    var onResend: () async -> Void
    var onChangeEmail: () -> Void
    @State private var code = ""
    @FocusState private var isFocused: Bool
    @Environment(\.theme) private var theme

    private static let length = 6

    var body: some View {
        Section {
            TextField("6-digit code", text: $code)
                .textContentType(.oneTimeCode)
                .keyboardType(.numberPad)
                .monospacedDigit()
                .focused($isFocused)
                .accessibilityIdentifier("signInCode")
                .onChange(of: code) { old, new in codeChanged(from: old, to: new) }
        } header: {
            Text("Enter the code sent to \(email)").textCase(nil)
        } footer: {
            Text("It can take a minute. If nothing comes, look in spam and check that this is the email you were invited with.")
        }
        .listRowBackground(theme.colors.card)
        .onAppear { isFocused = true }
        Section {
            AccountButton(title: "Sign In", isWorking: isWorking, action: submit)
                .disabled(code.count != Self.length || isWorking)
                .accessibilityIdentifier("submitCode")
            Button("Send a New Code", action: resend)
                .disabled(isWorking)
                .accessibilityIdentifier("resendCode")
            Button("Use Another Email", action: onChangeEmail)
                .disabled(isWorking)
                .accessibilityIdentifier("changeEmail")
        } footer: {
            AccountError(text: error)
        }
        .listRowBackground(theme.colors.card)
    }

    /// Digits only (a pasted "123 456" works); a full code is sent at once.
    private func codeChanged(from old: String, to new: String) {
        let digits = String(new.filter { $0.isASCII && $0.isNumber }.prefix(Self.length))
        if digits != new { code = digits } else if digits.count == Self.length, old != new { submit() }
    }

    private func submit() {
        guard code.count == Self.length, !isWorking else { return }
        Task { await onSubmit(code) }
    }

    private func resend() {
        code = ""
        Task { await onResend() }
    }
}

#Preview { Form { CodeStep(email: "sam@example.com", isWorking: false, onSubmit: { _ in }, onResend: {}, onChangeEmail: {}) }.themed() }
#Preview("Checking, dark") {
    Form { CodeStep(email: "sam@example.com", isWorking: true, onSubmit: { _ in }, onResend: {}, onChangeEmail: {}) }
        .themed().preferredColorScheme(.dark)
}
