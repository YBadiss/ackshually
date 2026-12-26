import SwiftUI

/// Settings' Account row: the signed-in email, or Sign In (Debug builds). Pushes `AccountPage`.
struct AccountSection: View {
    var content: AccountContent
    @Environment(\.theme) private var theme

    var body: some View {
        Section("Account") {
            NavigationLink(value: AccountPage()) {
                if let account = content.account { Text(account.email) } else { Text("Sign In") }
            }
            .accessibilityIdentifier("account")
        }
        .listRowBackground(theme.colors.card)
    }
}

#Preview {
    NavigationStack {
        Form {
            AccountSection(content: AccountContent(account: Fixtures.account))
            AccountSection(content: AccountContent())
        }
    }
    .themed()
}
