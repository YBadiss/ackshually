import SwiftUI
import AckshuallyCore

/// Settings › the account: sign out (here or everywhere) and delete it.
struct AccountView: View {
    var account: Account
    var isWorking = false
    var error: String?
    var actions: AccountActions
    @State private var confirmingSignOut = false
    @State private var confirmingDelete = false
    @Environment(\.theme) private var theme

    var body: some View {
        Form {
            Section { LabeledContent("Email", value: account.email).accessibilityIdentifier("accountEmail") }
                .listRowBackground(theme.colors.card)
            Section {
                AccountButton(title: "Sign Out", isWorking: isWorking) { confirmingSignOut = true }
                    .accessibilityIdentifier("signOut")
                    .confirmationDialog("Sign out?", isPresented: $confirmingSignOut, titleVisibility: .visible) {
                        Button("Sign Out on This Device") { signOut(everywhere: false) }
                        Button("Sign Out Everywhere", role: .destructive) { signOut(everywhere: true) }
                    } message: {
                        Text("Your games stay on this device. You need a new code to sign in again.")
                    }
            }
            .listRowBackground(theme.colors.card)
            Section {
                Button("Delete Account", role: .destructive) { confirmingDelete = true }
                    .accessibilityIdentifier("deleteAccount")
                    .confirmationDialog("Delete your account?", isPresented: $confirmingDelete, titleVisibility: .visible) {
                        Button("Delete Account", role: .destructive, action: delete)
                    } message: {
                        Text("Everything kept in your account is erased, for good. The games on this device stay here.")
                    }
            } footer: {
                AccountError(text: error)
            }
            .listRowBackground(theme.colors.card)
        }
        .disabled(isWorking)
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle("Account")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func signOut(everywhere: Bool) {
        Task { await actions.signOut(everywhere) }
    }

    private func delete() {
        Task { await actions.delete() }
    }
}

#Preview { NavigationStack { AccountView(account: Fixtures.account, actions: AccountActions()) }.themed() }
#Preview("Failed, dark, AX5") {
    NavigationStack {
        AccountView(account: Fixtures.account, error: "Couldn't reach the server. Check your connection and try again.", actions: AccountActions())
    }
    .themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
#Preview("Signing out, French") {
    NavigationStack { AccountView(account: Fixtures.account, isWorking: true, actions: AccountActions()) }.themed().previewInFrench()
}
