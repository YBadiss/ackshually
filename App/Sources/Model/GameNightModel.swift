import Foundation
import Observation
import AckshuallyCore

/// Game Night (S18): asks the session's questions out loud and says the answers, over the same `AnswerSession` as the
/// viewer. Hold the button to talk and let go to ask; a tap starts, and another one asks. A press while the app talks
/// hushes it (a tap does only that). The microphone and the voice are never on together.
@MainActor
@Observable
final class GameNightModel {
    /// A press shorter than this is a tap.
    static let tap: Duration = .milliseconds(350)
    /// People let go on their last word: the microphone stays on this long.
    static let tail: Duration = .milliseconds(300)
    /// A tap started it and nobody ended it.
    static let longestQuestion: Duration = .seconds(45)

    private enum Mic: Equatable { case off, on(tapToSend: Bool), ending }

    /// What was said of the answer on screen.
    private struct Said: Equatable {
        var verdict = false
        var reason = false
        var failure = false
    }

    /// What the answer has so far: the screen says what's new each time it changes.
    struct Progress: Equatable {
        var verdict: String?
        var confidence: Confidence?
        var reason: String?
        var phase: AnswerPhase
    }

    let session: AnswerSession
    private let ear: any SpeechListening
    private let voice: any SpeechOutput
    private let language: String
    private let tail: Duration
    private let now: () -> ContinuousClock.Instant
    private var mic = Mic.off
    private var said = Said()
    private var nothingHeard = false
    /// Asked while the last answer was still being written: it goes once that one is done, so it can follow up on it.
    private var next: String?
    private var asked = 0
    @ObservationIgnored private var pressedAt: ContinuousClock.Instant?
    /// This press hushed the voice or cancelled the question: a tap does nothing more.
    @ObservationIgnored private var interrupted = false
    @ObservationIgnored private var pressSends = false
    @ObservationIgnored private var micTask: Task<Void, Never>?

    init(session: AnswerSession, ear: any SpeechListening, voice: any SpeechOutput, language: String = LanguageDisplay.app(),
         tail: Duration = GameNightModel.tail, now: @escaping () -> ContinuousClock.Instant = { .now }) {
        self.session = session
        self.ear = ear
        self.voice = voice
        self.language = language
        self.tail = tail
        self.now = now
        // An answer from before isn't said by itself: only again, on demand.
        if session.answer != nil { said = Said(verdict: true, reason: true, failure: true) }
    }

    // MARK: Screen

    var content: GameNightContent {
        GameNightContent(state: state, question: mic != .off ? ear.transcript : (next ?? session.answer?.question ?? ""),
                         note: ear.error ?? (nothingHeard
                            ? String(localized: "Didn't catch that. Hold the button while you talk.", comment: "Game Night: nothing was heard") : nil))
    }

    /// The voice heard, theirs or its own.
    var level: Float { voice.isSpeaking ? voice.level : ear.level }
    var progress: Progress {
        Progress(verdict: session.answer?.verdict, confidence: session.answer?.confidence, reason: session.answer?.spokenReason, phase: session.phase)
    }

    private var isListening: Bool { if case .on = mic { true } else { false } }

    private var state: GameNightContent.State {
        if case .on(let tapToSend) = mic { return .listening(tapToSend: tapToSend) }
        if mic == .ending || next != nil { return .checking }
        guard session.answer != nil else { return .ready }
        if case .failed(let f) = session.phase { return .failed(f.message) }
        if !said.verdict || voice.isPending { return .checking }
        // Between the verdict and its reason the voice can pause for a moment.
        return voice.isSpeaking || (session.isBusy && !said.reason) ? .speaking : .answered
    }

    // MARK: The button

    func press() {
        guard pressedAt == nil else { return }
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

    /// Stops the voice, or a question whose answer hasn't started. An answer already being said is still written to
    /// the end, so it is in the session and the next question can follow up on it.
    private func hush() {
        if voice.isSpeaking {
            voice.stop()
            interrupted = true
        }
        if next != nil {
            next = nil
            interrupted = true
        } else if session.isBusy, !said.verdict {
            session.stop()
            session.draft = ""
            interrupted = true
        }
        // What it hadn't said yet stays unsaid.
        if session.answer != nil { said = Said(verdict: true, reason: true, failure: true) }
    }

    // MARK: Listening

    private func listen() {
        micTask?.cancel()
        ear.cancel()
        nothingHeard = false
        mic = .on(tapToSend: false)
        micTask = Task {
            await ear.start()
            // Let go (or allowed the microphone, the first time) before it was on.
            guard !Task.isCancelled, isListening else { return ear.cancel() }
            guard ear.isRecording else { return mic = .off }
            try? await Task.sleep(for: Self.longestQuestion)
            if !Task.isCancelled, isListening { send() }
        }
    }

    private func stopListening() {
        micTask?.cancel()
        mic = .off
        ear.cancel()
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
            if question.isEmpty { nothingHeard = true } else { ask(question) }
        }
    }

    // MARK: Asking

    func ask(_ question: String) {
        nothingHeard = false
        say(waitingLine)
        asked += 1
        if session.isBusy { next = question } else { start(question) }
    }

    func retry() {
        guard let q = session.answer?.question else { return }
        ask(q)
    }

    private func start(_ question: String) {
        next = nil
        said = Said()
        session.spoken = true
        session.ask(question)
    }

    // MARK: Saying the answer

    /// Says what arrived since the last call: the verdict (once its confidence is known), then why.
    func sayNews() {
        if let next, !session.isBusy { return start(next) }
        guard next == nil, let a = session.answer else { return }
        if case .failed(let f) = session.phase, !said.failure {
            said.failure = true
            return say(f.message)
        }
        if !said.verdict, let line = verdictLine(a) {
            said.verdict = true
            say(line)
        }
        if said.verdict, !said.reason, let reason = a.spokenReason {
            said.reason = true
            say(reason)
        }
        if session.phase == .done { said.reason = true }
    }

    func sayAgain() {
        guard let a = session.answer, let line = verdictLine(a) else { return }
        voice.stop()
        say(line)
        if let reason = a.spokenReason { say(reason) }
    }

    /// The waiting words must come at once.
    func prepare() { voice.prepare(waitingLines, language: language) }

    /// Another voice was picked: hear it, on the answer if there is one.
    func voiceChanged() {
        prepare()
        guard mic == .off, next == nil, !session.isBusy else { return }
        voice.stop()
        if session.answer?.verdict != nil { sayAgain() } else { say(waitingLines[1]) }
    }

    private func say(_ text: String) { voice.speak(text, language: language) }

    private func verdictLine(_ a: LiveAnswer) -> String? {
        guard let verdict = a.verdict else { return nil }
        switch a.confidence {
        case .stated: return verdict
        case .inferred: return String(localized: "It's not spelled out, but I'd say: \(verdict)", comment: "Game Night, spoken: the verdict was worked out from the rules, then the verdict")
        case .notCovered: return String(localized: "The rulebook doesn't say. \(verdict)", comment: "Game Night, spoken: the rules don't settle it, then the likeliest verdict")
        case nil: return nil
        }
    }

    /// Covers the seconds before an answer. Not the same words each time.
    private var waitingLine: String { waitingLines[asked % waitingLines.count] }

    private var waitingLines: [String] {
        [String(localized: "Let me check.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Hold on, I know this one.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Give me a second.", comment: "Game Night, spoken while the answer comes")]
    }

    // MARK: Leaving

    /// Quiet: the microphone and the voice are off (Show Me, Back, the app in the background).
    func leave() {
        pressedAt = nil
        stopListening()
        voice.stop()
        next = nil
        session.spoken = false
    }
}
