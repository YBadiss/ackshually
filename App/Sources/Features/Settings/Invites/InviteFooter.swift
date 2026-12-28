import SwiftUI
import AckshuallyCore

/// Under Invite Someone: what a link does, how many are left, and what went wrong.
struct InviteFooter: View {
    var content: InvitesContent

    var body: some View {
        VStack(alignment: .leading) {
            AccountError(text: content.error)
            Text("Makes a link to send to a friend. It lets one person in.")
            if let left = content.invites?.left { Text("\(left) invitations left.").accessibilityIdentifier("invitesLeft") }
        }
    }
}

#Preview { Form { Section {} footer: { InviteFooter(content: InvitesContent(invites: InviteLinks(links: [], left: 3))) } }.themed() }
