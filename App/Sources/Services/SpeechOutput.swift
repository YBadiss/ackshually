import AVFoundation
import Observation

/// Says things out loud, one after the other.
@MainActor
protocol SpeechOutput: AnyObject {
    var isSpeaking: Bool { get }
    /// 0...1, like the microphone's: for the rings around the round button.
    var level: Float { get }
    /// It was asked to talk but there is no sound yet: the voice is still on its way.
    var isPending: Bool { get }
    /// Fetches lines it will say soon.
    func prepare(_ lines: [String], language: String)
    /// After what is being said; `language`: ISO 639-1.
    func speak(_ text: String, language: String)
    /// At once, dropping what was still to say.
    func stop()
}

extension SpeechOutput {
    var isPending: Bool { false }
    func prepare(_ lines: [String], language: String) {}
}

/// The system's voices: on the device, free. Speaks when the server's voice (`ServerVoice`) can't. Heard with the phone on silent (it only speaks when asked to), over quieter music.
@MainActor
@Observable
final class SystemVoice: NSObject, SpeechOutput {
    /// What is being said and still to say.
    private var queue: [ObjectIdentifier: AVSpeechUtterance] = [:]
    @ObservationIgnored private let audioID = UUID()
    @ObservationIgnored private lazy var synthesizer: AVSpeechSynthesizer = {
        let s = AVSpeechSynthesizer()
        s.delegate = self
        return s
    }()
    @ObservationIgnored private var voices: [String: AVSpeechSynthesisVoice] = [:]

    var isSpeaking: Bool { !queue.isEmpty }
    /// The system doesn't give its voice's loudness: a new value at each word, so the rings move with what is heard.
    private(set) var level: Float = 0

    /// Looking the voices up waits on the system, which it objects to from inside a task.
    func prepare(_ lines: [String], language: String) {
        _ = synthesizer
        _ = voice(for: language)
    }

    func speak(_ text: String, language: String) {
        let u = AVSpeechUtterance(string: text)
        u.voice = voice(for: language)
        let id = ObjectIdentifier(u)
        queue[id] = u
        Task {
            try? await AudioUse.shared.take(audioID, category: .playback, mode: .spokenAudio)
            // Hushed meanwhile.
            if let u = queue[id] { synthesizer.speak(u) }
        }
    }

    func stop() {
        guard isSpeaking else { return }
        queue = [:]
        level = 0
        synthesizer.stopSpeaking(at: .immediate)
        release()
    }

    private func release() { Task { [audioID] in await AudioUse.shared.release(audioID) } }

    private func finished(_ id: ObjectIdentifier) {
        guard queue.removeValue(forKey: id) != nil, queue.isEmpty else { return }
        level = 0
        release()
    }

    private func voice(for language: String) -> AVSpeechSynthesisVoice? {
        if let v = voices[language] { return v }
        let region = Locale.current.region?.identifier
        let v = Self.best(AVSpeechSynthesisVoice.speechVoices().filter { $0.voiceTraits.isEmpty }, language: language, region: region)
            ?? AVSpeechSynthesisVoice(language: SpeechContext(language: language)
                .locales(device: .current, supported: AVSpeechSynthesisVoice.speechVoices().map(\.language)).first)
        voices[language] = v
        return v
    }

    /// A man's, like the server's, then the best one here (enhanced and premium ones are downloads), then their region's
    /// accent. Only Apple's natural voices: the others are robots and jokes. nil: the system's own pick.
    private static func best(_ voices: [AVSpeechSynthesisVoice], language: String, region: String?) -> AVSpeechSynthesisVoice? {
        voices.filter { $0.identifier.hasPrefix("com.apple.voice.") && $0.language.hasPrefix(language + "-") }
            .max { rank($0, region) < rank($1, region) }
    }

    private static func rank(_ v: AVSpeechSynthesisVoice, _ region: String?) -> Int {
        // Where no voice is from their region: British or from France, which everyone is used to.
        let accent = region.map(v.language.hasSuffix) == true ? 2 : ["en-GB", "fr-FR"].contains(v.language) ? 1 : 0
        return (v.gender == .male ? 100 : 0) + v.quality.rawValue * 3 + accent
    }
}

extension SystemVoice: AVSpeechSynthesizerDelegate {
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, willSpeakRangeOfSpeechString range: NSRange, utterance: AVSpeechUtterance) {
        Task { @MainActor in if self.isSpeaking { self.level = .random(in: 0.2...1) } }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in self.finished(id) }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        let id = ObjectIdentifier(utterance)
        Task { @MainActor in self.finished(id) }
    }
}
