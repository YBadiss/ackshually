import AckshuallyCore

/// What asking looks like right now, on the ask screen and over the rulebook alike. Plain values: `AskModel` makes it,
/// previews and tests write it.
struct AskContent: Equatable {
    enum State: Equatable {
        /// Nothing asked yet.
        case ready
        /// The microphone is on. `tapToSend`: started with a tap, so a tap sends (else letting go does).
        case listening(tapToSend: Bool)
        case checking
        /// The short answer is here and being said.
        case speaking
        case answered
        case failed(AnswerFailure)
    }

    var state = State.ready
    /// The question on screen, or being heard.
    var question = ""
    /// The question's.
    var photos: [QuestionPhoto] = []
    /// While the answer comes: what the meeple says to cover the wait.
    var waitingLine = ""
    /// The short answer, the same read or heard.
    var answer: String?
    /// The way to the whole answer (nil: there is nothing more to see).
    var rule: RuleLink?
    /// The last press heard nothing, or the microphone can't be used: why.
    var note: String?

    var isListening: Bool { if case .listening = state { true } else { false } }
    var hasAnswer: Bool { state == .speaking || state == .answered }
    /// The microphone button stops what's going on instead of listening.
    var canHush: Bool { state == .checking || state == .speaking }
}
