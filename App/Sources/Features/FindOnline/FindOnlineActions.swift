import Foundation

/// What the Find Online sheet (S15) can do; the glue view binds these to `FindOnlineModel`.
struct FindOnlineActions {
    var search: () -> Void
    var toggle: (_ id: String) -> Void
    var add: () -> Void
    var cancel: () -> Void
    var open: (URL) -> Void
    /// nil: no dictation.
    var dictate: (() -> Void)?

    @MainActor static let none = FindOnlineActions(search: {}, toggle: { _ in }, add: {}, cancel: {}, open: { _ in }, dictate: {})
}
