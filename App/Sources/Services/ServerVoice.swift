import AVFoundation
import Observation

/// Game Night's voice: the server's, the same good one on every phone. A line it can't get (no internet, the day's limit)
/// is said by the phone's own voice.
@MainActor
@Observable
final class ServerVoice: SpeechOutput {
    private struct Line {
        var text: String
        var language: String
        var audio: Task<Data?, Never>
    }

    /// What is being said and still to say.
    private var queue: [Line] = []
    private(set) var isPending = false
    private(set) var level: Float = 0
    @ObservationIgnored private let lines: any SpokenLines
    @ObservationIgnored private let settings: any AppSettings
    @ObservationIgnored private let phone: any SpeechOutput
    @ObservationIgnored private let audioID = UUID()
    /// Lines already here or on their way: the waiting words, and Say It Again.
    @ObservationIgnored private var kept: [String: Task<Data?, Never>] = [:]
    @ObservationIgnored private var talking: Task<Void, Never>?
    @ObservationIgnored private var player: AVAudioPlayer?

    init(lines: any SpokenLines, settings: any AppSettings, phone: any SpeechOutput = SystemVoice()) {
        self.lines = lines
        self.settings = settings
        self.phone = phone
    }

    var isSpeaking: Bool { !queue.isEmpty }

    func prepare(_ texts: [String], language: String) {
        phone.prepare(texts, language: language)
        for t in texts { _ = audio(t, language) }
    }

    func speak(_ text: String, language: String) {
        if queue.isEmpty { isPending = true }
        // Fetched now, while the line before it is being said.
        queue.append(Line(text: text, language: language, audio: audio(text, language)))
        if talking == nil { talking = Task { await talk() } }
    }

    func stop() {
        talking?.cancel()
        talking = nil
        queue = []
        player?.stop()
        phone.stop()
        quiet()
    }

    private func quiet() {
        player = nil
        isPending = false
        level = 0
        Task { [audioID] in await AudioUse.shared.release(audioID) }
    }

    /// A line that failed is asked for again the next time.
    private func audio(_ text: String, _ language: String) -> Task<Data?, Never> {
        let voice = settings.voice
        let key = "\(voice.rawValue) \(language) \(text)"
        if let t = kept[key] { return t }
        let t = Task { [lines] in
            let data = try? await lines.audio(text, language: language, voice: voice)
            if data == nil { kept[key] = nil }
            return data
        }
        kept[key] = t
        return t
    }

    private func talk() async {
        while let line = queue.first {
            let data = await line.audio.value
            if Task.isCancelled { return }
            let played = if let data { await play(data) } else { false }
            if Task.isCancelled { return }
            if !played {
                phone.speak(line.text, language: line.language)
                isPending = false
                await follow { [phone] in phone.isSpeaking ? phone.level : nil }
                if Task.isCancelled { return }
            }
            queue.removeFirst()
        }
        talking = nil
        quiet()
    }

    private func play(_ data: Data) async -> Bool {
        guard let p = try? AVAudioPlayer(data: data) else { return false }
        try? await AudioUse.shared.take(audioID, category: .playback, mode: .spokenAudio)
        // Hushed meanwhile.
        if Task.isCancelled { return false }
        p.isMeteringEnabled = true
        guard p.play() else { return false }
        player = p
        isPending = false
        await follow {
            guard p.isPlaying else { return nil }
            p.updateMeters()
            return max(0, min(1, 1 + p.averagePower(forChannel: 0) / 40))
        }
        return true
    }

    /// The rings move with the voice until it ends (nil).
    private func follow(_ loudness: () -> Float?) async {
        while !Task.isCancelled, let l = loudness() {
            level = l
            try? await Task.sleep(for: .milliseconds(60))
        }
    }
}
