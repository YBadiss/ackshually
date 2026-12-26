import Foundation
import Observation
import AckshuallyCore

/// Settings › Invite People: who was invited, and one more.
@MainActor
@Observable
final class InvitesModel {
    private(set) var content = InvitesContent()
    @ObservationIgnored private let inviting: any Inviting

    init(inviting: any Inviting) { self.inviting = inviting }

    /// When Settings opens or the account changes. A failure only leaves the row out.
    func load(account: String?) async {
        content = InvitesContent()
        guard let account, let invites = try? await inviting.list(account: account), !Task.isCancelled else { return }
        content.invites = invites
    }

    /// True once it's sent.
    func invite(_ email: String, account: String?) async -> Bool {
        let email = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let account, content.canInvite, !email.isEmpty else { return false }
        content.isWorking = true
        content.error = nil
        content.sentTo = nil
        defer { content.isWorking = false }
        do {
            content.invites = try await inviting.invite(email, account: account)
            content.sentTo = email
            return true
        } catch {
            content.error = Self.text(error)
            return false
        }
    }

    static func text(_ error: Error) -> String {
        switch (error as? ClaudeAPIError)?.code {
        case "email_taken": String(localized: "This person already has an account, or an invitation.", comment: "Inviting someone by email")
        case "no_invites_left": String(localized: "You have no invitations left.", comment: "Inviting someone by email")
        case "too_many_invites": String(localized: "That's enough invitations for today. Try again tomorrow.", comment: "Inviting someone by email")
        default: AccountModel.text(error)
        }
    }
}
