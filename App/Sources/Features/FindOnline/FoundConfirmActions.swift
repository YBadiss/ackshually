import AckshuallyCore

/// What Find Online's confirm step (S15, step 4) can do; the glue view binds these to `LibraryModel`.
struct FoundConfirmActions {
    var setRole: (_ fileName: String, BookRole) -> Void
    /// Add to <game> (false) or Create new game (true), when a game in My Games matched.
    var setCreatesNew: (Bool) -> Void
    /// Create Root / Add 2 Books to Root.
    var confirm: () -> Void
    var cancel: () -> Void

    @MainActor static let none = FoundConfirmActions(setRole: { _, _ in }, setCreatesNew: { _ in }, confirm: {}, cancel: {})
}
