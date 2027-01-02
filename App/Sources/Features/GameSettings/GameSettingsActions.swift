import AckshuallyCore

/// What a game's settings can change. Previews and tests pass `.none`.
struct GameSettingsActions {
    /// Puts an add-on in play, or takes it out.
    var toggle: (String) -> Void = { _ in }
    var setLanguage: (String) -> Void = { _ in }
    var setRole: (String, BookRole) -> Void = { _, _ in }
    var renameBook: (String, String) -> Void = { _, _ in }
    /// nil: unknown.
    var setBookLanguage: (String, String?) -> Void = { _, _ in }
    var removeBook: (String) -> Void = { _ in }
    var addBook: () -> Void = {}
    var renameGame: (String) -> Void = { _ in }
    var deleteGame: () -> Void = {}

    @MainActor static let none = GameSettingsActions()
}
