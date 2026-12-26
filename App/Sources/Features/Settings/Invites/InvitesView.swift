import SwiftUI
import AckshuallyCore

/// Settings › Invite People: an email to send an invitation to, and the people invited so far.
struct InvitesView: View {
    var content: InvitesContent
    /// True once it's sent.
    var onInvite: (String) async -> Bool
    @State private var email = ""
    @Environment(\.theme) private var theme

    var body: some View {
        Form {
            Section {
                TextField("Email", text: $email)
                    .textContentType(.emailAddress)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.send)
                    .onSubmit(send)
                    .accessibilityIdentifier("inviteEmail")
                AccountButton(title: "Send Invitation", isWorking: content.isWorking, action: send)
                    .disabled(!canSend)
                    .accessibilityIdentifier("sendInvite")
            } footer: {
                InviteFooter(content: content)
            }
            .listRowBackground(theme.colors.card)
            if let invites = content.invites?.invites, !invites.isEmpty {
                Section("Invited") {
                    ForEach(invites) { InviteRow(invite: $0) }
                }
                .listRowBackground(theme.colors.card)
            }
        }
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle("Invite People")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var canSend: Bool { email.contains("@") && content.canInvite }

    private func send() {
        guard canSend else { return }
        Task { if await onInvite(email) { email = "" } }
    }
}

#Preview("A few left") { NavigationStack { InvitesView(content: Fixtures.invites, onInvite: { _ in true }) }.themed() }
#Preview("None left, failed, dark, AX5") {
    NavigationStack {
        InvitesView(content: InvitesContent(invites: Invites(invites: Fixtures.invites.invites!.invites, left: 0), error: "You have no invitations left."),
                    onInvite: { _ in false })
    }
    .themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
#Preview("Just sent, French") {
    NavigationStack { InvitesView(content: InvitesContent(invites: Invites(invites: [], left: 1), sentTo: "ann@example.com"), onInvite: { _ in true }) }
        .themed().previewInFrench()
}
