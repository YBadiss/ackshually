import AckshuallyCore

/// What the Invite People page asks for.
struct InviteActions {
    /// The new link, to share; nil when it wasn't made (`InvitesContent.error`).
    var make: () async -> InviteLinks.Link? = { nil }
    var cancel: (InviteLinks.Link) async -> Void = { _ in }
}
