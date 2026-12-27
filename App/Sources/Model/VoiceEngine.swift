/// The recognizers dictation tries, in this order: the next one when one is unavailable on the device or for the language.
enum VoiceEngine: CaseIterable, Sendable {
    /// `SpeechAnalyzer` + `DictationTranscriber`, primed with the game's terms (contextual strings).
    case dictation
    /// `SpeechAnalyzer` + `SpeechTranscriber` (no hints), then close words snapped to the game's terms.
    case speechModel
    /// `SFSpeechRecognizer` with the game's terms: the baseline.
    case legacy
}
