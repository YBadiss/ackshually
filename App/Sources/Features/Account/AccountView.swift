import SwiftUI
import AckshuallyCore

/// Settings › the account: whether the library is saved to it, sign out (here or everywhere), delete it.
struct AccountView: View {
    var account: Account
    var content = AccountContent()
    var actions: AccountActions
    @State private var confirmingSignOut = false
    @State private var confirmingDelete = false
    @Environment(\.theme) private var theme

    var body: some View {
        Form {
            Section {
                LabeledContent("Email", value: account.email).accessibilityIdentifier("accountEmail")
                if let library = content.library { LibraryStatusRow(status: library) }
            }
            .listRowBackground(theme.colors.card)
            Section {
                AccountButton(title: "Sign Out", isWorking: content.isWorking) { confirmingSignOut = true }
                    .accessibilityIdentifier("signOut")
                    .confirmationDialog("Sign out?", isPresented: $confirmingSignOut, titleVisibility: .visible) {
                        Button("Sign Out on This Device") { signOut(.here) }
                        Button("Sign Out Everywhere", role: .destructive) { signOut(.everywhere) }
                    } message: {
                        Text("Your games stay in your account and leave this device. Sign in again to get them back.")
                    }
                    .modifier(LosingChangesDialog(signOut: content.signOutLosesChanges, onSignOut: { signOut($0, losingChanges: true) },
                                                  onCancel: actions.keepSignedIn))
            }
            .listRowBackground(theme.colors.card)
            Section { PrivacyLink() }.listRowBackground(theme.colors.card)
            Section {
                Button("Delete Account", role: .destructive) { confirmingDelete = true }
                    .accessibilityIdentifier("deleteAccount")
                    .confirmationDialog("Delete your account?", isPresented: $confirmingDelete, titleVisibility: .visible) {
                        Button("Delete Account", role: .destructive, action: delete)
                    } message: {
                        Text("Everything kept in your account is erased, for good. The games on this device stay here.")
                    }
            } footer: {
                AccountError(text: content.error)
            }
            .listRowBackground(theme.colors.card)
        }
        .disabled(content.isWorking)
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle("Account")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func signOut(_ how: AccountContent.SignOut, losingChanges: Bool = false) {
        Task { await actions.signOut(how, losingChanges) }
    }

    private func delete() {
        Task { await actions.delete() }
    }
}

#Preview { NavigationStack { AccountView(account: Fixtures.account, content: AccountContent(library: .saved), actions: AccountActions()) }.themed() }
#Preview("Offline, changes waiting") {
    NavigationStack {
        AccountView(account: Fixtures.account, content: AccountContent(library: .waiting, signOutLosesChanges: .here), actions: AccountActions())
    }
    .themed()
}
#Preview("Failed, dark, AX5") {
    NavigationStack {
        AccountView(account: Fixtures.account, content: AccountContent(error: "Couldn't reach the server. Check your connection and try again.", library: .waiting),
                    actions: AccountActions())
    }
    .themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
#Preview("Signing out, French") {
    NavigationStack { AccountView(account: Fixtures.account, content: AccountContent(isWorking: true, library: .saving), actions: AccountActions()) }
        .themed().previewInFrench()
}
