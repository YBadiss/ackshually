/// What can be done in Talk. Previews and tests pass `.none`.
struct TalkActions {
    /// The microphone button goes down, comes up, or the system took the touch away.
    var press: () -> Void = {}
    var release: () -> Void = {}
    var cancelPress: () -> Void = {}
    /// One of Chess's questions tapped.
    var send: (String) -> Void = { _ in }
    /// The question again, or a book that couldn't be read.
    var retry: () -> Void = {}
    /// Says the short answer, or hushes it.
    var toggleVoice: () -> Void = {}
    /// Offered when the failure is fixed there.
    var openSettings: () -> Void = {}

    @MainActor static let none = TalkActions()
}

extension TalkActions {
    @MainActor init(_ viewer: ViewerModel) {
        let asking = viewer.asking
        self.init(press: asking.press, release: asking.release, cancelPress: asking.cancelPress,
                  send: { asking.ask($0, aloud: true) }, retry: asking.retry, toggleVoice: asking.toggleVoice,
                  openSettings: { viewer.presentation.settings = true })
    }
}
