import AckshuallyCore

/// What the Invite People page shows.
struct InvitesContent: Equatable {
    /// nil: not known yet, or inviting isn't open; Settings then has no row for it.
    var invites: InviteLinks?
    var isWorking = false
    var error: String?

    var canInvite: Bool { !isWorking && invites?.left != 0 }
}
