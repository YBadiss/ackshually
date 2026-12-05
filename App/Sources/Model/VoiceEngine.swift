import Foundation

/// Settings → Voice Engine (developer only): which recognizer dictation tries first. The next ones in this order
/// are the fallbacks when it's unavailable on the device or for the language. Everyone else gets `.dictation`.
enum VoiceEngine: String, CaseIterable, Identifiable, Sendable {
    /// `SpeechAnalyzer` + `DictationTranscriber`, primed with the game's terms (contextual strings).
    case dictation
    /// `SpeechAnalyzer` + `SpeechTranscriber` (no hints), then close words snapped to the game's terms.
    case speechModel
    /// `SFSpeechRecognizer` with the game's terms: the baseline.
    case legacy

    var id: Self { self }

    var title: String {
        switch self {
        case .dictation: String(localized: "Dictation + game terms", comment: "Voice engine (developer setting)")
        case .speechModel: String(localized: "Speech model + correction", comment: "Voice engine (developer setting)")
        case .legacy: String(localized: "Legacy recognizer", comment: "Voice engine (developer setting)")
        }
    }

    /// This one, then the fallbacks.
    var tries: [VoiceEngine] { Array(Self.allCases.drop { $0 != self }) }

    /// The engine `settings` picks: the developer's choice, else the default.
    static func chosen(by settings: any AppSettings) -> VoiceEngine {
        SettingsSection.visible(for: settings).contains(.voiceEngine) ? settings.voiceEngine : .dictation
    }

    /// The developer label by the mic: the engine listening, and the one asked for when it fell back.
    static func note(active: VoiceEngine, wanted: VoiceEngine) -> String {
        active == wanted ? active.title
            : String(localized: "\(active.title) (\(wanted.title) unavailable)", comment: "Voice engine label: the one listening, then the one that wasn't available")
    }
}
