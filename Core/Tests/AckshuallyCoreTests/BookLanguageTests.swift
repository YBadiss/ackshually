import XCTest
@testable import AckshuallyCore

/// Languages (#102): each book has one, a game can hold several, a session plays one.
final class BookLanguageTests: XCTestCase {
    private let t0 = Date(timeIntervalSince1970: 1_800_000_000)

    /// Root with its English and French books (titles only; no rulebook content).
    private func root(playLanguage: String? = nil) -> LibraryEntry {
        LibraryEntry(id: "law-en.pdf", title: "Root", added: t0, lastOpened: t0, books: [
            LibraryBook(fileName: "law-en.pdf", title: "Law of Root", language: "en"),
            LibraryBook(fileName: "learn-en.pdf", title: "Learning to Play", language: "en"),
            LibraryBook(fileName: "loi-fr.pdf", title: "La Loi de Root", language: "fr"),
            LibraryBook(fileName: "riverfolk-en.pdf", title: "Riverfolk", role: .addOn, ticked: true, language: "en"),
            LibraryBook(fileName: "riviere-fr.pdf", title: "La Rivière", role: .addOn, ticked: false, language: "fr"),
            LibraryBook(fileName: "faq.pdf", title: "FAQ", role: .addOn, ticked: true, language: "multi"),
            LibraryBook(fileName: "errata.pdf", title: "Errata", role: .addOn, ticked: true),
        ], playLanguage: playLanguage)
    }

    func testLanguagesAreThoseWithACoreBookInBookOrder() {
        XCTAssertEqual(root().languages, ["en", "fr"])
        var addOnOnly = root()
        addOnOnly.books[2].role = .addOn
        XCTAssertEqual(addOnOnly.languages, ["en"], "a language with only add-ons can't be played")
    }

    func testBooksInPlayKeepOnlyTheSessionLanguageAndBooksOfEveryLanguage() {
        XCTAssertEqual(root(playLanguage: "fr").booksInPlay.map(\.fileName), ["loi-fr.pdf", "faq.pdf", "errata.pdf"])
        XCTAssertEqual(root(playLanguage: "fr").notInPlay.map(\.fileName), ["riviere-fr.pdf"],
                       "only the language's unticked add-ons are 'not in play'; other languages aren't part of the session")
        XCTAssertEqual(root(playLanguage: "en").booksInPlay.map(\.fileName),
                       ["law-en.pdf", "learn-en.pdf", "riverfolk-en.pdf", "faq.pdf", "errata.pdf"])
        XCTAssertEqual(root().booksInPlay.count, 6, "no language chosen (sessions from before): every book in play")
    }

    func testNextLanguageRemembersTheChoiceThenPrefersTheDevice() {
        XCTAssertEqual(root(playLanguage: "fr").nextLanguage(preferring: ["en"]), "fr")
        XCTAssertEqual(root().nextLanguage(preferring: ["de", "fr"]), "fr")
        XCTAssertEqual(root().nextLanguage(preferring: ["de"]), "en", "else the game's first language")
        XCTAssertEqual(root(playLanguage: "de").nextLanguage(), "en", "a language the game no longer has isn't kept")
        let unknown = LibraryEntry(fileName: "azul.pdf", title: "Azul", added: t0, lastOpened: t0)
        XCTAssertNil(unknown.nextLanguage(preferring: ["fr"]))
        XCTAssertEqual(unknown.forNextSession(preferring: ["fr"]).booksInPlay.count, 1, "unknown language: the book plays")
    }

    func testDetectionFillsOnlyUnknownLanguagesAndTheUserWins() {
        var idx = LibraryIndex(entries: [root()])
        XCTAssertTrue(idx.fillLanguage("errata.pdf", "en"))
        XCTAssertEqual(idx.entries[0].book("errata.pdf")?.language, "en")
        XCTAssertFalse(idx.fillLanguage("loi-fr.pdf", "en"), "a known language isn't overwritten by detection")
        idx.setLanguage("loi-fr.pdf", in: "law-en.pdf", to: "de")
        XCTAssertEqual(idx.entries[0].book("loi-fr.pdf")?.language, "de")
        XCTAssertFalse(idx.fillLanguage("missing.pdf", "en"))
        idx.setPlayLanguage("law-en.pdf", "fr")
        XCTAssertEqual(idx.entries[0].playLanguage, "fr")
    }

    func testLanguagesSurviveTheIndexFileAndOldFilesHaveNone() throws {
        var idx = LibraryIndex(entries: [root(playLanguage: "fr")])
        idx = try LibraryIndex(data: idx.data())
        XCTAssertEqual(idx.entries[0].playLanguage, "fr")
        XCTAssertEqual(idx.entries[0].books.map(\.language), ["en", "en", "fr", "en", "fr", "multi", nil])
        let old = #"{"version":2,"entries":[{"id":"a.pdf","title":"Azul","added":"2026-01-01T00:00:00Z","lastOpened":"2026-01-01T00:00:00Z","books":[{"fileName":"a.pdf","title":"Azul","role":"core","ticked":true}]}]}"#
        let decoded = try LibraryIndex(data: Data(old.utf8))
        XCTAssertNil(decoded.entries[0].books[0].language)
        XCTAssertNil(decoded.entries[0].playLanguage)
    }

    func testReviewCarriesLanguagesIntoTheLibrary() {
        var batch = ImportBatch(files: [("loi.pdf", "La Loi de Root"), ("riviere.pdf", "La Rivière")])
        batch.fillLanguage("loi.pdf", "fr")
        batch.leaveUnsorted(games: [])
        batch.fillLanguage("loi.pdf", "en")
        XCTAssertEqual(batch.groups.flatMap(\.books).first { $0.fileName == "loi.pdf" }?.language, "fr", "detection only fills")
        XCTAssertFalse(batch.hasEdits)
        batch.setLanguage("riviere.pdf", to: "fr")
        XCTAssertTrue(batch.hasEdits)
        var idx = LibraryIndex()
        idx.add(batch, at: t0)
        XCTAssertEqual(idx.fileNames.compactMap { f in idx.game(containing: f)?.book(f)?.language }, ["fr", "fr"])
    }

    func testASessionKeepsItsLanguage() throws {
        var log = SessionLog(gameID: "root")
        let game = root().forNextSession(preferring: ["fr"])
        let s = log.start(books: game.booksInPlay, language: game.playLanguage, at: t0)
        XCTAssertEqual(s.language, "fr")
        XCTAssertEqual(try SessionLog(data: log.data()).sessions[0].language, "fr")
    }
}

/// The server's language on the import's lines (#102).
final class ImportLanguageTests: XCTestCase {
    func testSortedAndReadyLinesCarryTheLanguage() throws {
        var p = ImportLineParser()
        XCTAssertEqual(try p.parse(#"{"step":"sorted","role":"core","title":"La Loi","firstPages":"","language":"fr"}"#),
                       .sorted(SortedBook(role: .core, title: "La Loi", language: "fr")))
        XCTAssertEqual(try p.parse(#"{"step":"sorted","role":"add_on","firstPages":""}"#), .sorted(SortedBook(role: .addOn)),
                       "an older server: unknown")
    }
}
