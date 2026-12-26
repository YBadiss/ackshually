import Foundation
import AVFoundation
import Speech
import Observation

/// Live transcription for push-to-talk (S3), on-device. Listens in `context`'s language (the session's, or the
/// search's) for its terms (the game's title and glossary), with `engine` (Settings → Voice Engine for developers):
/// `SpeechAnalyzer` + `DictationTranscriber` primed with the terms (the default), `SpeechAnalyzer` +
/// `SpeechTranscriber` with the transcript snapped to the terms afterwards, or `SFSpeechRecognizer`. An engine
/// unavailable on the device or for the language falls back to the next one (an analyzer model that can be
/// downloaded is, for next time).
@MainActor
@Observable
final class SpeechInput {
    private(set) var transcript = ""
    private(set) var isRecording = false
    /// 0…1, for the little waveform.
    private(set) var level: Float = 0
    var error: String?
    /// The engine listening (and the one asked for if it fell back), for developers; nil otherwise.
    private(set) var engineNote: String?
    /// What to listen for; set before `start()` (applies from the next one).
    @ObservationIgnored var context = SpeechContext()
    /// The engine to try first (`VoiceEngine.chosen(by:)`).
    @ObservationIgnored var engine = VoiceEngine.dictation
    /// Developers see which engine is listening.
    @ObservationIgnored var showsEngine = false

    // Created on first use, not at launch: building the engine at startup slowed the first frame and made the
    // system load speech/keyboard language assets before anyone asked.
    @ObservationIgnored private lazy var audio = AVAudioEngine()
    // SFSpeechRecognizer
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    // SpeechAnalyzer
    @ObservationIgnored private var analyzer: SpeechAnalyzer?
    @ObservationIgnored private var inputs: AsyncStream<AnalyzerInput>.Continuation?
    @ObservationIgnored private var results: Task<Void, Never>?

    private typealias Feed = @Sendable (AVAudioPCMBuffer, AVAudioTime) -> Void

    func start() async {
        guard !isRecording else { return }
        error = nil
        transcript = ""
        guard await Self.authorize() else {
            error = String(localized: "Allow Microphone and Speech Recognition in Settings to ask by voice.", comment: "Dictation error")
            return
        }
        do {
            var picked: (engine: VoiceEngine, start: () async throws -> Feed)?
            for e in engine.tries {
                if e == .legacy {
                    if let r = legacyRecognizer(), r.isAvailable { picked = (e, { self.startRecognizer(r) }) }
                } else if let l = await listener(e) {
                    picked = (e, { try await self.startAnalyzer(l, primed: e == .dictation,
                                                                corrector: e == .speechModel ? GlossaryCorrector(terms: self.context.terms) : nil) })
                }
                if picked != nil { break }
            }
            guard let picked else {
                error = String(localized: "Speech recognition isn't available right now.", comment: "Dictation error")
                return
            }
            engineNote = showsEngine ? VoiceEngine.note(active: picked.engine, wanted: engine) : nil

            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)
            let feed = try await picked.start()

            let input = audio.inputNode
            let format = input.outputFormat(forBus: 0)
            input.removeTap(onBus: 0)
            let tap = Self.tapBlock(feed: feed) { [weak self] lvl in
                Task { @MainActor in self?.level = lvl }
            }
            if #available(iOS 27, *) {
                // iOS 27 replaces installTap(…block:) with a throwing variant. The SDK only exposes it as the raw
                // `__installTap(…error:block:)`, imported as `throws` with a placeholder `error: ()` argument.
                try input.__installTap(onBus: 0, bufferSize: 1024, format: format, error: (), block: tap)
            } else {
                input.installTap(onBus: 0, bufferSize: 1024, format: format, block: tap)
            }
            audio.prepare()
            try audio.start()
            isRecording = true
        } catch {
            self.error = String(localized: "Couldn't start the microphone: \(error.localizedDescription)", comment: "Dictation error: the system's reason")
            teardown()
        }
    }

    /// Stops listening and returns the transcript so far.
    @discardableResult
    func stop() -> String {
        request?.endAudio()
        teardown()
        return transcript
    }

    func cancel() {
        task?.cancel()
        teardown()
        transcript = ""
    }

    private func teardown() {
        if audio.isRunning { audio.stop() }
        audio.inputNode.removeTap(onBus: 0)
        request = nil
        task = nil
        inputs?.finish()
        inputs = nil
        results?.cancel()
        results = nil
        if let analyzer { Task { await analyzer.cancelAndFinishNow() } }
        analyzer = nil
        isRecording = false
        level = 0
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    // MARK: SpeechAnalyzer

    /// A transcriber module and its results as (text, isFinal).
    private struct Listener {
        var module: any SpeechModule
        var results: any AsyncSequence<(String, Bool), any Error>
    }

    /// The engine's transcriber for the context's language, when its model is on the device. A model that can be
    /// downloaded is, in the background, for next time; this time falls back.
    private func listener(_ engine: VoiceEngine) async -> Listener? {
        switch engine {
        case .dictation:
            let supported = await DictationTranscriber.supportedLocales.map { $0.identifier(.bcp47) }
            guard let id = context.locales(device: .current, supported: supported).first else { return nil }
            let t = DictationTranscriber(locale: Locale(identifier: id), preset: .progressiveShortDictation)
            guard await Self.installed(t) else { return nil }
            return Listener(module: t, results: t.results.map { (String($0.text.characters), $0.isFinal) })
        case .speechModel:
            let supported = await SpeechTranscriber.supportedLocales.map { $0.identifier(.bcp47) }
            guard let id = context.locales(device: .current, supported: supported).first else { return nil }
            let t = SpeechTranscriber(locale: Locale(identifier: id), preset: .progressiveTranscription)
            guard await Self.installed(t) else { return nil }
            return Listener(module: t, results: t.results.map { (String($0.text.characters), $0.isFinal) })
        case .legacy:
            return nil
        }
    }

    nonisolated private static func installed(_ module: any SpeechModule) async -> Bool {
        switch await AssetInventory.status(forModules: [module]) {
        case .installed:
            return true
        case .supported:
            Task.detached(priority: .utility) {
                try? await AssetInventory.assetInstallationRequest(supporting: [module])?.downloadAndInstall()
            }
            return false
        default:
            return false
        }
    }

    /// Starts the analyzer (`primed`: with the context's terms); returns what the microphone tap feeds it.
    private func startAnalyzer(_ listener: Listener, primed: Bool, corrector: GlossaryCorrector?) async throws -> Feed {
        let analyzer = SpeechAnalyzer(modules: [listener.module])
        if primed, !context.terms.isEmpty {
            let c = AnalysisContext()
            c.contextualStrings[.general] = context.terms
            try await analyzer.setContext(c)
        }
        let convert = try await Self.converter(for: listener.module)
        let (stream, inputs) = AsyncStream<AnalyzerInput>.makeStream()
        try await analyzer.start(inputSequence: stream)
        self.analyzer = analyzer
        self.inputs = inputs
        results = Task { [weak self] in
            var final = ""
            do {
                for try await (text, isFinal) in listener.results {
                    guard let self, !Task.isCancelled else { return }
                    let joined = [final, text.trimmingCharacters(in: .whitespaces)].filter { !$0.isEmpty }.joined(separator: " ")
                    if isFinal { final = joined }
                    self.transcript = corrector?.correct(joined) ?? joined
                }
            } catch {
                if !Task.isCancelled { self?.teardown() }
            }
        }
        return { buffer, time in
            // Only used on the audio thread, one buffer at a time.
            for input in (try? convert(buffer, time)) ?? [] { inputs.yield(input) }
        }
    }

    /// The microphone's buffers as the analyzer's input: the system's converter, or ours on iOS 26.
    nonisolated private static func converter(
        for module: any SpeechModule
    ) async throws -> @Sendable (AVAudioPCMBuffer, AVAudioTime) throws -> [AnalyzerInput] {
        if #available(iOS 27, *) {
            let converter = Unchecked(try await AnalyzerInputConverter.converter(compatibleWith: [module]))
            return { try converter.value.convert($0, at: $1) }
        }
        let converter = Unchecked(try await AnalyzerAudioConverter.converter(compatibleWith: [module]))
        return { buffer, _ in [AnalyzerInput(buffer: try converter.value.convert(buffer))] }
    }

    // MARK: SFSpeechRecognizer

    private func legacyRecognizer() -> SFSpeechRecognizer? {
        let supported = SFSpeechRecognizer.supportedLocales().map { $0.identifier(.bcp47) }
        let id = context.locales(device: .current, supported: supported).first
        return id.flatMap { SFSpeechRecognizer(locale: Locale(identifier: $0)) } ?? SFSpeechRecognizer()
    }

    private func startRecognizer(_ recognizer: SFSpeechRecognizer) -> Feed {
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
        req.contextualStrings = context.terms
        request = req
        task = recognizer.recognitionTask(with: req) { [weak self] result, err in
            let text = result?.bestTranscription.formattedString
            let final = result?.isFinal ?? false
            Task { @MainActor in
                guard let self else { return }
                if let text { self.transcript = text }
                if err != nil || final { self.teardown() }
            }
        }
        let shared = Unchecked(req)
        return { buffer, _ in shared.value.append(buffer) }
    }

    /// Audio objects handed to the tap, which uses them on the audio thread only.
    private final class Unchecked<Value>: @unchecked Sendable {
        let value: Value
        init(_ value: Value) { self.value = value }
    }

    // MARK: Microphone

    /// Built outside the main actor: the tap runs on the audio thread.
    nonisolated private static func tapBlock(feed: @escaping Feed, level: @escaping @Sendable (Float) -> Void) -> AVAudioNodeTapBlock {
        { buffer, time in
            feed(buffer, time)
            guard let ch = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return }
            var sum: Float = 0
            for i in 0..<Int(buffer.frameLength) { sum += ch[i] * ch[i] }
            let rms = (sum / Float(buffer.frameLength)).squareRoot()
            level(min(1, rms * 12))
        }
    }

    nonisolated private static func authorize() async -> Bool {
        let speech = await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in
            SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0 == .authorized) }
        }
        guard speech else { return false }
        return await AVAudioApplication.requestRecordPermission()
    }
}
