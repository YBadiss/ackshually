import AckshuallyCore

/// What asking looks like right now, in Talk and in Rules alike. Plain values: `AskModel` makes it,
/// previews and tests write it.
struct AskContent: Equatable {
    enum State: Equatable {
        /// The books in play aren't read yet: nothing can be asked.
        case reading(BookReading)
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
    /// While the answer comes, or a book is read: what the meeple says to cover the wait.
    var waitingLine = ""
    /// The short answer, the same read or heard.
    var answer: String?
    /// The last press heard nothing, or the microphone can't be used: why.
    var note: String?

    var isListening: Bool { if case .listening = state { true } else { false } }
    var hasAnswer: Bool { state == .speaking || state == .answered }
    /// It looks things up in the rulebook.
    var isBusy: Bool { state == .checking || isReading }
    /// Nothing can be asked.
    var isReading: Bool { if case .reading = state { true } else { false } }
    /// The microphone button stops what's going on instead of listening.
    var canHush: Bool { state == .checking || state == .speaking }
}
