import SwiftUI
import AckshuallyCore

/// Under the invite field: what they get, how many are left, and how the last one went.
struct InviteFooter: View {
    var content: InvitesContent

    var body: some View {
        VStack(alignment: .leading) {
            if content.error != nil {
                AccountError(text: content.error)
            } else if let email = content.sentTo {
                Label("Invitation sent to \(email).", systemImage: "checkmark.circle").accessibilityIdentifier("inviteSent")
            }
            Text("They get an email with a link to install the app. Sending it again to the same address doesn't use another invitation.")
            if let left = content.invites?.left { Text("\(left) invitations left.").accessibilityIdentifier("invitesLeft") }
        }
    }
}

#Preview { Form { Section {} footer: { InviteFooter(content: InvitesContent(invites: Invites(invites: [], left: 3), sentTo: "ann@example.com")) } }.themed() }
