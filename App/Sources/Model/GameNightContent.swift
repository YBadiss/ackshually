import AckshuallyCore

/// What the Game Night screen (S18) shows. Plain values: `GameNightModel` makes it, previews and tests write it.
struct GameNightContent: Equatable {
    enum State: Equatable {
        /// Nothing asked yet.
        case ready
        /// The microphone is on. `tapToSend`: started with a tap, so a tap sends (else letting go does).
        case listening(tapToSend: Bool)
        case checking
        case speaking
        /// Said: it can be repeated or shown.
        case answered
        case failed(String)
    }

    var state = State.ready
    /// The question as heard, or being heard.
    var question = ""
    /// The question's.
    var photos: [QuestionPhoto] = []
    /// Added for the next question.
    var waiting: [QuestionPhoto] = []
    /// The last press heard nothing, or the microphone can't be used: why.
    var note: String?

    var isListening: Bool { if case .listening = state { true } else { false } }
    /// There is an answer to say again or show.
    var hasAnswer: Bool { state == .speaking || state == .answered }
}
