import SwiftUI
import AckshuallyCore

/// Someone invited, and whether they signed in.
struct InviteRow: View {
    var invite: Invites.Invite

    var body: some View {
        LabeledContent(invite.email) {
            if invite.joined { Text("Joined") } else { Text("Not Yet") }
        }
        .accessibilityIdentifier("invite-\(invite.email)")
    }
}

#Preview { Form { ForEach(Fixtures.invites.invites!.invites) { InviteRow(invite: $0) } }.themed() }
