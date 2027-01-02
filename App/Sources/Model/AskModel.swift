import Foundation
import Observation
import AckshuallyCore

/// Asking, out loud (Talk) or typed (Rules): one `AnswerSession`, one microphone, one voice. An answer is the same either
/// way; asked out loud, its short version is also said. Hold the button to talk and let go to ask; a tap
/// starts, and another one asks. A press while it talks or checks hushes it (a tap does only that). The microphone and
/// the voice are never on together.
@MainActor
@Observable
final class AskModel {
    /// A press shorter than this is a tap.
    static let tap: Duration = .milliseconds(350)
    /// People let go on their last word: the microphone stays on this long.
    static let tail: Duration = .milliseconds(300)
    /// A tap started it and nobody ended it.
    static let longestQuestion: Duration = .seconds(45)
    /// The meeple says something else this often while it checks or reads: it isn't stuck.
    static let nextLine: Duration = .seconds(4)

    private enum Mic: Equatable { case off, on(tapToSend: Bool), ending }

    /// What was said of the answer on screen.
    private struct Said: Equatable {
        var answer = false
        var failure = false
    }

    private struct Question {
        var text: String
        var aloud: Bool
    }

    let session: AnswerSession
    private let preparation: BookPreparationModel?
    private let ear: any SpeechListening
    private let voice: any SpeechOutput
    private let language: String
    private let tail: Duration
    private let now: () -> ContinuousClock.Instant
    private var mic = Mic.off
    private var said = Said()
    private var nothingHeard = false
    /// Asked while the last answer was still being written: it goes once that one is done, so it can follow up on it.
    private var next: Question?
    /// The question on screen was asked out loud: its answer is said.
    private var aloud = false
    /// What covers the wait.
    private(set) var waitingLine = ""
    /// Lines said while it reads a book.
    private var asides = 0
    @ObservationIgnored private var waiting = WaitingLines()
    @ObservationIgnored private var pressedAt: ContinuousClock.Instant?
    /// This press hushed the voice or cancelled the question: a tap does nothing more.
    @ObservationIgnored private var interrupted = false
    @ObservationIgnored private var pressSends = false
    /// The question being checked is dropped when this press ends, not when it starts: its panel stays under the finger.
    @ObservationIgnored private var dropsQuestion = false
    @ObservationIgnored private var micTask: Task<Void, Never>?

    init(session: AnswerSession, preparation: BookPreparationModel? = nil, ear: any SpeechListening, voice: any SpeechOutput, language: String = LanguageDisplay.app(),
         tail: Duration = AskModel.tail, now: @escaping () -> ContinuousClock.Instant = { .now }) {
        self.session = session
        self.preparation = preparation
        self.ear = ear
        self.voice = voice
        self.language = language
        self.tail = tail
        self.now = now
        if session.answer != nil { shown() }
    }

    // MARK: Screen

    var content: AskContent {
        let isNew = mic != .off || next != nil
        let answer = isNew ? nil : session.answer
        let state = state
        var c = AskContent(state: state, question: mic != .off ? ear.transcript : (next?.text ?? answer?.question ?? ""),
                           photos: answer?.photos ?? [], waitingLine: coveringLine(state),
                           note: ear.error ?? (nothingHeard
                              ? String(localized: "Didn't catch that. Hold the button while you talk.", comment: "Asking out loud: nothing was heard") : nil))
        if c.hasAnswer, let answer {
            c.answer = shortAnswer(answer)
        }
        return c
    }

    private func coveringLine(_ state: AskContent.State) -> String {
        switch state {
        case .reading(let r): r.words(line: asides)
        case .checking: waitingLine
        default: ""
        }
    }

    /// A question on its way that the session doesn't have yet.
    var isAskingNext: Bool { mic == .ending || next != nil }

    /// Something to cover: run `keepTalking` while it's on screen.
    var isWaiting: Bool { content.isBusy }

    /// Another line every few seconds until there is nothing to wait for.
    func keepTalking() async {
        while isWaiting, (try? await Task.sleep(for: Self.nextLine)) != nil { sayMore() }
    }

    func sayMore() {
        if case .reading = state { asides += 1 } else if state == .checking { waitingLine = waiting.next() }
    }

    /// The voice heard, theirs or its own.
    var level: Float { voice.isSpeaking ? voice.level : ear.level }

    private var isListening: Bool { if case .on = mic { true } else { false } }

    private var state: AskContent.State {
        if let reading = preparation?.reading { return .reading(reading) }
        if case .on(let tapToSend) = mic { return .listening(tapToSend: tapToSend) }
        if mic == .ending || next != nil { return .checking }
        guard session.answer != nil else { return .ready }
        if case .failed(let f) = session.phase { return .failed(f) }
        if !said.answer { return .checking }
        return voice.isSpeaking ? .speaking : .answered
    }

    // MARK: The button

    func press() {
        guard pressedAt == nil, preparation?.reading == nil else { return }
        pressedAt = now()
        interrupted = false
        pressSends = isListening
        if pressSends { return }
        hush()
        listen()
    }

    func release() {
        guard let start = pressedAt else { return }
        pressedAt = nil
        guard isListening else { return }
        if pressSends || now() - start >= Self.tap {
            send()
        } else if interrupted {
            stopListening()
        } else {
            mic = .on(tapToSend: true)
        }
    }

    /// The system took the touch away (an alert, a call).
    func cancelPress() {
        guard pressedAt != nil else { return }
        pressedAt = nil
        stopListening()
    }

    /// Stops the voice, or (`dropQuestion`) a question whose answer hasn't started. An answer already being said is still written to
    /// the end, so it is in the session and the next question can follow up on it.
    private func hush() {
        if voice.isSpeaking {
            voice.stop()
            interrupted = true
        }
        if next != nil {
            next = nil
            interrupted = true
        } else if session.isBusy, !said.answer {
            dropsQuestion = true
            interrupted = true
        }
        // What it hadn't said yet stays unsaid.
        if session.answer != nil { said = Said(answer: true, failure: true) }
    }

    private func dropQuestion() {
        guard dropsQuestion else { return }
        dropsQuestion = false
        session.stop()
        // Typed words go back into the field, to rephrase.
        if aloud { session.draft = "" }
    }

    // MARK: Listening

    private func listen() {
        micTask?.cancel()
        ear.cancel()
        nothingHeard = false
        mic = .on(tapToSend: false)
        prepare()
        micTask = Task {
            await ear.start()
            // Let go (or allowed the microphone, the first time) before it was on.
            guard !Task.isCancelled, isListening else { return ear.cancel() }
            guard ear.isRecording else { return stopListening() }
            try? await Task.sleep(for: Self.longestQuestion)
            if !Task.isCancelled, isListening { send() }
        }
    }

    private func stopListening() {
        micTask?.cancel()
        mic = .off
        ear.cancel()
        dropQuestion()
    }

    private func send() {
        micTask?.cancel()
        guard ear.isRecording else { return stopListening() }
        mic = .ending
        micTask = Task {
            try? await Task.sleep(for: tail)
            guard !Task.isCancelled else { return }
            let question = ear.stop().trimmingCharacters(in: .whitespacesAndNewlines)
            mic = .off
            dropQuestion()
            if question.isEmpty { nothingHeard = !isSilent } else { ask(question, aloud: !isSilent) }
        }
    }

    // MARK: Asking

    /// Typed, or `aloud`: heard, or tapped in Talk (Chess's questions).
    func ask(_ text: String, aloud: Bool = false) {
        let question = Question(text: text.trimmingCharacters(in: .whitespacesAndNewlines), aloud: aloud)
        guard !question.text.isEmpty, preparation?.reading == nil else { return }
        hush()
        dropQuestion()
        nothingHeard = false
        waitingLine = waiting.next()
        if aloud { say(waitingLine) }
        if session.isBusy {
            session.draft = ""
            next = question
        } else {
            start(question)
        }
    }

    /// The same question once more, or the book that couldn't be read.
    func retry() {
        if let preparation, preparation.reading != nil {
            asides = 0
            return preparation.again()
        }
        guard let q = session.answer?.question else { return }
        session.reusePhotos()
        ask(q, aloud: aloud && !isSilent)
    }

    /// Stop, in Rules: the question is taken back, its words to rephrase.
    func stop() {
        if let next {
            session.draft = next.text
            self.next = nil
        } else {
            session.stop()
        }
    }

    private func start(_ question: Question) {
        next = nil
        said = Said()
        aloud = question.aloud
        session.aloud = aloud
        session.ask(question.text)
        // Nobody to ask yet (Settings opened, the words are back in the field): what was on screen stays.
        if !session.isBusy { shown() }
    }

    // MARK: The short answer

    /// The answer changed: its short version is shown, and said if it was asked out loud, as soon as it is here.
    func answerChanged() {
        if let next, !session.isBusy { return start(next) }
        guard next == nil, let a = session.answer else { return }
        if case .failed(let f) = session.phase, !said.failure {
            said.failure = true
            if aloud { say(f.message) }
        } else if !said.answer, let line = shortAnswer(a) {
            said.answer = true
            if aloud { say(line) }
        }
    }

    /// An earlier answer is on screen: it isn't said by itself.
    func shown() {
        quiet()
        aloud = false
        said = Said(answer: true, failure: true)
    }

    /// The speaker button: says the short answer, or hushes it.
    func toggleVoice() {
        if voice.isSpeaking { return voice.stop() }
        guard let a = session.answer, let line = shortAnswer(a) else { return }
        say(line)
    }

    /// The waiting words must come at once. Fetched while they talk: typing needs none.
    private func prepare() { voice.prepare(waiting.upcoming, language: language) }

    private func say(_ text: String) { voice.speak(text, language: language) }

    /// The words written to be read at a glance or heard; an answer from before them has its verdict.
    private func shortAnswer(_ a: LiveAnswer) -> String? {
        a.spokenAnswer ?? (session.phase == .done ? a.verdict : nil)
    }

    // MARK: Rules

    /// In Rules nothing is said. The voice stops, a microphone still listening is given up, and a question already asked (or
    /// being written down) gets its answer there, unsaid.
    var isSilent = false {
        didSet {
            guard isSilent, !oldValue else { return }
            pressedAt = nil
            aloud = false
            next?.aloud = false
            nothingHeard = false
            voice.stop()
            if isListening { stopListening() }
        }
    }

    // MARK: Leaving

    /// The microphone and the voice are off (back to the games, the app in the background). An answer still comes.
    func quiet() {
        pressedAt = nil
        stopListening()
        voice.stop()
        next = nil
    }
}
