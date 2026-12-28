import XCTest
@testable import Ackshually

/// The String Catalog as the app resolves it (#102): French is in the bundle, plurals pick the right variant in both
/// languages, and placeholders land in French word order. Milliseconds: strings only, no views. Whether every string has
/// French is `App/Scripts/strings.py check` (CI's Unit job), not this.
final class LocalizationTests: XCTestCase {
    private func fr(_ resource: LocalizedStringResource) -> String {
        var r = resource
        r.locale = Locale(identifier: "fr_FR")
        return String(localized: r)
    }

    private func en(_ resource: LocalizedStringResource) -> String {
        var r = resource
        r.locale = Locale(identifier: "en_US")
        return String(localized: r)
    }

    func testTheAppShipsFrench() {
        XCTAssertTrue(Bundle.main.localizations.contains("fr"), "\(Bundle.main.localizations)")
        XCTAssertEqual(Bundle.main.developmentLocalization, "en")
    }

    func testFrenchStrings() {
        XCTAssertEqual(fr("My Games"), "Mes jeux")
        XCTAssertEqual(fr("Let's Play"), "C’est parti")
        XCTAssertEqual(fr("p.\(14)"), "p. 14")
        XCTAssertEqual(fr("Add a Game"), "Ajouter un jeu")
    }

    func testPluralsInEnglish() {
        XCTAssertEqual(en("\(1) questions"), "1 question")
    }

    /// French "one" covers 0 and 1.
    func testPluralsInFrench() {
        XCTAssertEqual(fr("\(0) questions"), "0 question")
        XCTAssertEqual(fr("\(1) questions"), "1 question")
        XCTAssertEqual(fr("\(6) questions"), "6 questions")
        XCTAssertEqual(fr("With \("Riverfolk"), \("Underworld") and \(1) more"), "Avec Riverfolk, Underworld et 1 autre")
        XCTAssertEqual(fr("With \("Riverfolk"), \("Underworld") and \(4) more"), "Avec Riverfolk, Underworld et 4 autres")
    }
}
