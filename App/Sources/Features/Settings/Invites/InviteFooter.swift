import SwiftUI
import AckshuallyCore

/// Under Invite a Player: what a link does, how many are left, and what went wrong.
struct InviteFooter: View {
    var content: InvitesContent

    var body: some View {
        VStack(alignment: .leading) {
            AccountError(text: content.error)
            Text("One link, one friend. Choose wisely.")
            if let left = content.invites?.left { Text("\(left) invitations left.").accessibilityIdentifier("invitesLeft") }
        }
    }
}

#Preview { Form { Section {} footer: { InviteFooter(content: InvitesContent(invites: InviteLinks(links: [], left: 3))) } }.themed() }
