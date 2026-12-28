import SwiftUI
import AckshuallyCore

/// One invitation link: who joined with it, or until when it works, to share again. Swipe to cancel it.
struct InviteRow: View {
    var link: InviteLinks.Link
    var onCancel: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        HStack {
            VStack(alignment: .leading) {
                title
                subtitle.font(.subheadline).foregroundStyle(theme.colors.secondaryLabel)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("invite-\(link.id)")
            Spacer()
            if !link.joined {
                ShareLink(item: link.url)
                    .labelStyle(.iconOnly)
                    .buttonStyle(.borderless)
                    .accessibilityIdentifier("shareInvite-\(link.id)")
            }
        }
        .swipeActions {
            if !link.joined { Button("Cancel Link", role: .destructive, action: onCancel) }
        }
        .contextMenu {
            if !link.joined {
                ShareLink(item: link.url)
                Button("Cancel Link", systemImage: "xmark.circle", role: .destructive, action: onCancel)
            }
        }
    }

    @ViewBuilder private var title: some View {
        if !link.joined {
            Text("Link from \(link.created, format: .dateTime.day().month(.wide))")
        } else if let email = link.email {
            Text(email)
        } else {
            Text("Deleted account")
        }
    }

    @ViewBuilder private var subtitle: some View {
        if link.joined { Text("At the table") } else { Text("For one person, until \(link.expires, format: .dateTime.day().month(.wide))") }
    }
}

#Preview { Form { ForEach(Fixtures.invites.invites!.links) { InviteRow(link: $0, onCancel: {}) } }.themed() }
