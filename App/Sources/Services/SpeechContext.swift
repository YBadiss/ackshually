import Foundation
import AckshuallyCore

/// What dictation listens for: the session's (or the search's) language and the game's words, passed to the
/// recognizer as contextual strings. Plain values, so choosing the locale and the terms is unit-tested without audio.
struct SpeechContext: Equatable, Sendable {
    /// What the recognizers take at most (SFSpeechRecognizer documents 100; DictationTranscriber gets the same).
    static let maxTerms = 100

    /// ISO 639-1 (`fr`); nil: the device's language.
    let language: String?
    /// The game title first, then the glossary (rulebook terms, then table talk): trimmed, without repeats
    /// (ignoring case), at most `maxTerms`.
    let terms: [String]

    init(language: String? = nil, gameTitle: String? = nil, terms: [String] = []) {
        self.language = language == BookLanguage.multi ? nil : language?.lowercased()
        var seen = Set<String>()
        var kept: [String] = []
        for term in [gameTitle].compactMap(\.self) + terms {
            let t = term.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !t.isEmpty, seen.insert(t.lowercased()).inserted else { continue }
            kept.append(t)
            if kept.count == Self.maxTerms { break }
        }
        self.terms = kept
    }

    /// The recognizer locales to try, best first, among `supported` (BCP 47, `fr-FR`): the language in the
    /// device's region, then in its own country (`fr-FR`, `en-US`), then any region; then the device's locale, then
    /// US English. Empty when none is supported.
    func locales(device: Locale, supported: [String]) -> [String] {
        let byKey = Dictionary(supported.map { (Self.key($0), $0) }, uniquingKeysWith: { a, _ in a })
        let deviceLanguage = device.language.languageCode?.identifier ?? "en"
        let region = device.region?.identifier
        var wanted: [String] = []
        for lang in [language, deviceLanguage].compactMap(\.self) {
            if let region { wanted.append("\(lang)-\(region)") }
            wanted.append(lang == "en" ? "en-US" : "\(lang)-\(lang)")
            wanted += supported.filter { Self.key($0).hasPrefix("\(lang)-") }.sorted()
        }
        wanted.append("en-US")
        var out: [String] = []
        for w in wanted {
            if let id = byKey[Self.key(w)], !out.contains(id) { out.append(id) }
        }
        return out
    }

    private static func key(_ id: String) -> String { id.replacingOccurrences(of: "_", with: "-").lowercased() }
}
