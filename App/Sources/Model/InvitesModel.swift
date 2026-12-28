import Foundation
import Observation
import AckshuallyCore

/// Settings › Invite People: links that let one person in each.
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

    /// A new link, to share.
    func make(account: String?) async -> InviteLinks.Link? {
        guard let account, content.canInvite else { return nil }
        await run { try await self.inviting.make(account: account) }
        guard content.error == nil, let invites = content.invites else { return nil }
        return invites.links.first { $0.id == invites.made }
    }

    func cancel(_ link: InviteLinks.Link, account: String?) async {
        guard let account, !content.isWorking else { return }
        await run {
            do {
                return try await self.inviting.cancel(link.id, account: account)
            } catch let e as ClaudeAPIError where e.code == "invite_gone" {
                // Someone joined with it meanwhile: the list says who.
                return try await self.inviting.list(account: account)
            }
        }
    }

    private func run(_ work: () async throws -> InviteLinks) async {
        content.isWorking = true
        content.error = nil
        do {
            content.invites = try await work()
        } catch {
            content.error = Self.text(error)
        }
        content.isWorking = false
    }

    static func text(_ error: Error) -> String {
        switch (error as? ClaudeAPIError)?.code {
        case "no_invites_left": String(localized: "You have no invitations left.", comment: "Making an invitation link")
        default: AccountModel.text(error)
        }
    }
}
