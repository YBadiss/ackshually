import XCTest
@testable import Ackshually

/// Dictation's language and words (no audio): the session's language picks the recognizer locale, with the device's
/// as the fallback; the game title and glossary become at most 100 contextual strings, without repeats.
final class SpeechContextTests: XCTestCase {
    private let supported = ["en-US", "en-GB", "fr-FR", "fr-CA", "de-DE"]

    func testLocaleFollowsTheSessionLanguageThenTheDevice() {
        let englishInFrance = Locale(identifier: "en_FR")
        XCTAssertEqual(SpeechContext(language: "fr").locales(device: englishInFrance, supported: supported).first, "fr-FR")
        XCTAssertEqual(SpeechContext(language: "fr").locales(device: Locale(identifier: "fr_CA"), supported: supported).first, "fr-CA")
        XCTAssertEqual(SpeechContext(language: "en").locales(device: Locale(identifier: "fr_FR"), supported: supported).first, "en-US")
        // No session language, or one with no recognizer: the device's, then US English.
        XCTAssertEqual(SpeechContext().locales(device: Locale(identifier: "de_DE"), supported: supported).first, "de-DE")
        XCTAssertEqual(SpeechContext(language: "eo").locales(device: Locale(identifier: "fr_BE"), supported: supported).first, "fr-FR")
        XCTAssertEqual(SpeechContext(language: "multi").locales(device: Locale(identifier: "ja_JP"), supported: supported), ["en-US"])
        XCTAssertEqual(SpeechContext(language: "fr").locales(device: englishInFrance, supported: []), [])
    }

    func testTermsAreTheTitleThenTheGlossaryDedupedAndCapped() {
        let glossary = ["Marquise de Chat", "  Canopée ", "marquise de chat", ""] + (1...150).map { "carte \($0)" }
        let c = SpeechContext(language: "fr", gameTitle: "Root", terms: glossary)
        XCTAssertEqual(c.terms.count, SpeechContext.maxTerms)
        XCTAssertEqual(Array(c.terms.prefix(4)), ["Root", "Marquise de Chat", "Canopée", "carte 1"])
        XCTAssertEqual(Set(c.terms.map { $0.lowercased() }).count, c.terms.count)
        XCTAssertEqual(SpeechContext(gameTitle: "Root").terms, ["Root"])
    }
}

/// The speech model's post-correction: close words snap to the game's terms; exact, short and distant ones stay.
final class GlossaryCorrectorTests: XCTestCase {
    private let corrector = GlossaryCorrector(terms: ["Marquise de Chat", "Vagabond", "Canopée", "card", "Eyrie Dynasties"])

    func testSnapsCloseWordsToTheTerms() {
        XCTAssertEqual(corrector.correct("est-ce que la marquis de chat peut bouger"), "est-ce que la Marquise de Chat peut bouger")
        XCTAssertEqual(corrector.correct("le vagabon attaque."), "le Vagabond attaque.")
        XCTAssertEqual(corrector.correct("la canopee"), "la Canopée")
        XCTAssertEqual(corrector.correct("can the eyrie dynasty build"), "can the Eyrie Dynasties build")
    }

    func testLeavesOtherWordsAlone() {
        XCTAssertEqual(corrector.correct("draw two cards"), "draw two cards", "short terms are never matched")
        XCTAssertEqual(corrector.correct("the vagabond moves"), "the vagabond moves", "an exact match stays as said")
        XCTAssertEqual(corrector.correct("the vacation ends"), "the vacation ends")
        XCTAssertEqual(GlossaryCorrector(terms: []).correct("anything"), "anything")
    }
}

/// Settings → Voice Engine: developers pick; everyone else gets dictation; each engine falls back to the next.
final class VoiceEngineTests: XCTestCase {
    func testOnlyDevelopersPick() {
        let dev = InMemorySettings(lastSessionDeveloper: true, voiceEngine: .legacy)
        XCTAssertEqual(VoiceEngine.chosen(by: dev), .legacy)
        if !SettingsSection.isDebugBuild {
            XCTAssertEqual(VoiceEngine.chosen(by: InMemorySettings(lastSessionDeveloper: false, voiceEngine: .legacy)), .dictation)
        }
        XCTAssertEqual(VoiceEngine.dictation.tries, [.dictation, .speechModel, .legacy])
        XCTAssertEqual(VoiceEngine.speechModel.tries, [.speechModel, .legacy])
        XCTAssertFalse(SettingsSection.visible(debugBuild: false, developer: false).contains(.voiceEngine))
    }
}
