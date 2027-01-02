/// What asking can ask for, on the ask screen and over the rulebook alike. Previews and tests pass `.none`.
struct AskActions {
    /// The microphone button goes down, comes up, or the system took the touch away.
    var press: () -> Void = {}
    var release: () -> Void = {}
    var cancelPress: () -> Void = {}
    /// Typed, or one of Chess's questions tapped.
    var send: (String) -> Void = { _ in }
    var retry: () -> Void = {}
    /// Says the short answer, or hushes it.
    var toggleVoice: () -> Void = {}
    var seeRule: () -> Void = {}
    /// Offered when the failure is fixed there.
    var openSettings: () -> Void = {}

    @MainActor static let none = AskActions()
}

extension AskActions {
    /// `seeRule` also goes to the rulebook from the ask screen.
    @MainActor init(_ viewer: ViewerModel, seeRule: @escaping () -> Void) {
        let asking = viewer.asking
        self.init(press: asking.press, release: asking.release, cancelPress: asking.cancelPress,
                  send: { asking.ask($0) }, retry: asking.retry, toggleVoice: asking.toggleVoice, seeRule: seeRule,
                  openSettings: { viewer.presentation.settings = true })
    }
}
