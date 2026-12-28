import SwiftUI
import AckshuallyCore

/// Settings › Invite People: a new link, shared at once, and what became of the others.
struct InvitesView: View {
    var content: InvitesContent
    var actions: InviteActions
    @State private var sharing: InviteLinks.Link?
    @Environment(\.theme) private var theme

    var body: some View {
        Form {
            Section {
                AccountButton(title: "Invite a Player", isWorking: content.isWorking, action: invite)
                    .disabled(!content.canInvite)
                    .accessibilityIdentifier("inviteSomeone")
            } footer: {
                InviteFooter(content: content)
            }
            .listRowBackground(theme.colors.card)
            if let links = content.invites?.links, !links.isEmpty {
                Section("Invitations") {
                    ForEach(links) { link in
                        InviteRow(link: link, onCancel: { Task { await actions.cancel(link) } })
                    }
                }
                .listRowBackground(theme.colors.card)
            }
        }
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle("Invite People")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $sharing) { ShareSheet(url: $0.url).presentationDetents([.medium, .large]).ignoresSafeArea() }
    }

    private func invite() {
        Task { sharing = await actions.make() }
    }
}

#Preview("A few left") { NavigationStack { InvitesView(content: Fixtures.invites, actions: InviteActions()) }.themed() }
#Preview("Shares a new link") {
    NavigationStack { InvitesView(content: Fixtures.invites, actions: InviteActions(make: { Fixtures.invites.invites!.links[0] })) }.themed()
}
#Preview("None left, failed, dark, AX5") {
    NavigationStack {
        InvitesView(content: InvitesContent(invites: InviteLinks(links: Fixtures.invites.invites!.links, left: 0), error: "You have no invitations left."),
                    actions: InviteActions())
    }
    .themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
#Preview("Nobody yet, French") {
    NavigationStack { InvitesView(content: InvitesContent(invites: InviteLinks(links: [], left: 5)), actions: InviteActions()) }
        .themed().previewInFrench()
}
