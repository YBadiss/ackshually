import SwiftUI

/// Sign in, first step: which email. Form sections. The keyboard waits for a tap: opening it while the app launches makes
/// UIKit log "Invalid UIScreen coordinate space conversion" (console check).
struct EmailStep: View {
    var isWorking: Bool
    var error: String?
    var onSubmit: (String) async -> Void
    @State private var email = ""
    @Environment(\.theme) private var theme

    private var canSend: Bool { email.contains("@") && !isWorking }

    var body: some View {
        Section {
            TextField("Email", text: $email)
                .textContentType(.emailAddress)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.send)
                .onSubmit(send)
                .accessibilityIdentifier("signInEmail")
        } header: {
            Text("Win the rules argument without leaving the table. We quote the rulebook, word for word.")
                .textCase(nil)
        } footer: {
            Text("We'll email you a 6-digit code. New here? Ask a friend for an invitation.")
        }
        .listRowBackground(theme.colors.card)
        Section {
            AccountButton(title: "Send Code", isWorking: isWorking, action: send)
                .disabled(!canSend)
                .accessibilityIdentifier("sendCode")
        } footer: {
            AccountError(text: error)
        }
        .listRowBackground(theme.colors.card)
    }

    private func send() {
        guard canSend else { return }
        Task { await onSubmit(email) }
    }
}

#Preview { Form { EmailStep(isWorking: false, onSubmit: { _ in }) }.themed() }
#Preview("Error, dark") {
    Form { EmailStep(isWorking: false, error: "That doesn't look like an email address.", onSubmit: { _ in }) }
        .themed().preferredColorScheme(.dark)
}
