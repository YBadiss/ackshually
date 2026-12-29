/// What the Game Night screen can ask for (`GameNightModel`); previews and tests pass `.none`.
struct GameNightActions {
    var press: () -> Void
    var release: () -> Void
    var cancelPress: () -> Void
    var sayAgain: () -> Void
    var retry: () -> Void
    /// The rulebook, with the answer on its sheet.
    var showMe: () -> Void

    @MainActor static let none = GameNightActions(press: {}, release: {}, cancelPress: {}, sayAgain: {}, retry: {}, showMe: {})
}
