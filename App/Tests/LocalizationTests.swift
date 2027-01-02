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
        XCTAssertEqual(fr("Read the Rules"), "Lire les règles")
        XCTAssertEqual(fr("p.\(14)"), "p. 14")
        XCTAssertEqual(fr("Add a Game"), "Ajouter un jeu")
    }

    func testPluralsInEnglish() {
        XCTAssertEqual(en("\(1) rulebooks"), "1 rulebook")
    }

    /// French "one" covers 0 and 1.
    func testPluralsInFrench() {
        XCTAssertEqual(fr("\(0) rulebooks"), "0 livret de règles")
        XCTAssertEqual(fr("\(1) rulebooks"), "1 livret de règles")
        XCTAssertEqual(fr("\(6) rulebooks"), "6 livrets de règles")
        XCTAssertEqual(fr("\(4) invitations left."), "Il reste 4 invitations.")
    }
}
