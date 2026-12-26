import AckshuallyCore

/// What the Invite People page shows.
struct InvitesContent: Equatable {
    /// nil: not known yet, or inviting isn't open; Settings then has no row for it.
    var invites: Invites?
    var isWorking = false
    var error: String?
    /// The latest one, just sent.
    var sentTo: String?

    var canInvite: Bool { !isWorking && invites?.left != 0 }
}
