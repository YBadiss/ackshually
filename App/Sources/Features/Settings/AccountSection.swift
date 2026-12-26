import SwiftUI

/// Settings' Account rows: the signed-in email, or Sign In (Debug builds), pushes `AccountPage`; Invite People, when it's
/// open to them, `InvitesPage`.
struct AccountSection: View {
    var content: AccountContent
    var canInvite = false
    @Environment(\.theme) private var theme

    var body: some View {
        Section("Account") {
            NavigationLink(value: AccountPage()) {
                if let account = content.account { Text(account.email) } else { Text("Sign In") }
            }
            .accessibilityIdentifier("account")
            if canInvite {
                NavigationLink("Invite People", value: InvitesPage()).accessibilityIdentifier("invitePeople")
            }
        }
        .listRowBackground(theme.colors.card)
    }
}

#Preview {
    NavigationStack {
        Form {
            AccountSection(content: AccountContent(account: Fixtures.account), canInvite: true)
            AccountSection(content: AccountContent())
        }
    }
    .themed()
}
