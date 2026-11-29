import Foundation

/// What Find Online's steps 1–3 (S15) can do, each with one meaning; the glue view binds these to `FindOnlineModel`.
struct FindOnlineActions {
    var search: () -> Void
    var toggle: (_ id: String) -> Void
    /// Step 1 → 3: the ticked rows go to the server.
    var download: () -> Void
    /// Every file failed: try the failed ones again.
    var retry: () -> Void
    /// Every file failed: back to step 1, ticks kept.
    var backToResults: () -> Void
    var cancel: () -> Void
    /// The in-app browser on a found book.
    var open: (PreviewPage) -> Void
    /// nil: no dictation.
    var dictate: (() -> Void)?

    @MainActor static let none = FindOnlineActions(search: {}, toggle: { _ in }, download: {}, retry: {}, backToResults: {}, cancel: {},
                                                   open: { _ in }, dictate: {})
}
