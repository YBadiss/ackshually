import XCTest
import AckshuallyCore
@testable import Ackshually

/// Languages (#102), app side: the game page picks the language first, then that language's books; Start Session plays
/// only those and remembers the language; the session shows it; the server's detection fills unknown books (never one
/// the user set); Find Online searches in the picked language and puts that language's books first. "Root" here is the
/// generated French fixture and the generated sample, never the real game's pages.
@MainActor
final class LanguageSessionTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!

    override func setUp() async throws {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "language-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
    }

    private func until(_ condition: () -> Bool, _ message: String = "timed out") async throws {
        for _ in 0..<600 where !condition() { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertTrue(condition(), message)
    }

    private func frenchLibrary(preparation: ScriptedPreparation = ScriptedPreparation(), finder: ScriptedFinder? = nil) -> LibraryModel {
        let l = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders(), preparation: preparation, finder: finder))
        l.preferredLanguages = ["fr", "en"]
        l.seedTwoLanguages()
        return l
    }

    private var rootID: String { Library.sampleFileName }

    // MARK: Session book selection

    func testTheGamePageShowsTheLanguagesAndOnlyThePickedLanguagesBooks() throws {
        let l = frenchLibrary()
        let game = try XCTUnwrap(l.game(rootID))
        let page = GamePageContent(game, sessions: l.sessions.log(rootID), preferred: l.preferredLanguages)
        XCTAssertEqual(page.languages, ["en", "fr"])
        XCTAssertEqual(page.language, "fr")
        XCTAssertTrue(page.showsLanguagePicker)
        XCTAssertEqual(page.books.map(\.fileName), ["loi-de-root.pdf"])
        XCTAssertEqual(page.startTitle, "Start Session")

        l.setPlayLanguage(rootID, "en")
        let english = GamePageContent(try XCTUnwrap(l.game(rootID)), sessions: l.sessions.log(rootID), preferred: l.preferredLanguages)
        XCTAssertEqual(english.books.map(\.fileName), [Library.sampleFileName])
    }

    func testStartSessionPlaysOnlyThatLanguagesBooksAndRemembersIt() throws {
        let l = frenchLibrary()
        l.navigationPath = [.game(id: rootID)]
        l.startSession(rootID)
        let french = try XCTUnwrap(l.sessions.ongoing(rootID))
        XCTAssertEqual(french.language, "fr")
        XCTAssertEqual(french.books.map(\.fileName), ["loi-de-root.pdf"])
        XCTAssertEqual(l.current?.rulebook.fileNames, ["loi-de-root.pdf"], "the viewer asks the French book only")

        l.setPlayLanguage(rootID, "en")
        l.navigationPath = [.game(id: rootID)]
        l.startSession(rootID)
        let english = try XCTUnwrap(l.sessions.ongoing(rootID))
        XCTAssertEqual(english.language, "en")
        XCTAssertEqual(english.books.map(\.fileName), [Library.sampleFileName])
        XCTAssertEqual(l.game(rootID)?.playLanguage, "en", "the language picked is remembered for next time")
        // The French session, reopened, still plays French.
        XCTAssertEqual(l.game(rootID)?.playing(french).booksInPlay.map(\.fileName), ["loi-de-root.pdf"])
    }

    func testAFirstSessionStartsInTheDevicesLanguage() throws {
        let l = frenchLibrary()
        var index = storage.loadIndex()
        index.setPlayLanguage(rootID, nil)
        storage.save(index)
        let fresh = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        fresh.preferredLanguages = ["de", "en"]
        fresh.navigationPath = [.game(id: rootID)]
        fresh.startSession(rootID)
        XCTAssertEqual(fresh.sessions.ongoing(rootID)?.language, "en", "no German books: the game's first language the device knows")
        _ = l
    }

    func testAGameInOneLanguageHasNoPickerAndItsSessionsStillShowTheLanguage() throws {
        let l = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        l.seedSampleSet()
        l.setBookLanguage(Library.sampleFileName, in: rootID, to: "en")
        let page = GamePageContent(try XCTUnwrap(l.game(rootID)), sessions: l.sessions.log(rootID))
        XCTAssertFalse(page.showsLanguagePicker)
        XCTAssertEqual(page.books.count, 2, "a book of unknown language plays in every language")
        l.navigationPath = [.game(id: rootID)]
        l.startSession(rootID)
        XCTAssertEqual(l.sessions.ongoing(rootID)?.language, "en")
    }

    func testSessionsFromBeforeLanguagesKeepEveryBook() throws {
        let l = frenchLibrary()
        let game = try XCTUnwrap(l.game(rootID))
        let old = GameSession(books: game.books)
        XCTAssertEqual(game.playing(old).booksInPlay.count, 2, "no language: nothing is filtered out")
        XCTAssertEqual(old.viewerSubtitle(), "")
        XCTAssertEqual(GameSession(books: [], language: "fr").viewerSubtitle(), "🇫🇷")
    }

    // MARK: Detection and overrides

    func testOpeningAGamesPageAsksTheServerForUnknownLanguagesOnly() async throws {
        let prep = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .none, language: "de")])
        let l = frenchLibrary(preparation: prep)
        l.setBookLanguage("loi-de-root.pdf", in: rootID, to: nil)
        l.navigationPath = [.game(id: rootID)]
        try await until({ l.game(rootID)?.book("loi-de-root.pdf")?.language == "de" }, "the server's language fills the unknown book")
        XCTAssertEqual(l.game(rootID)?.book(Library.sampleFileName)?.language, "en", "a known language isn't asked about or changed")
        l.setBookLanguage("loi-de-root.pdf", in: rootID, to: "fr")
        l.recordLanguage("loi-de-root.pdf", "de")
        XCTAssertEqual(l.game(rootID)?.book("loi-de-root.pdf")?.language, "fr", "the user's choice wins over detection")
    }

    func testFlagsAndNames() {
        XCTAssertEqual(LanguageDisplay.flag("fr"), "🇫🇷")
        XCTAssertEqual(LanguageDisplay.flag("de"), "🇩🇪")
        XCTAssertEqual(LanguageDisplay.flag("multi"), "🌐")
        XCTAssertEqual(LanguageDisplay.name("fr"), "French")
        XCTAssertEqual(LanguageDisplay.name("multi"), "Several languages")
        XCTAssertEqual(LanguageDisplay.device(["fr-CA", "en-US", "fr-FR"]), ["fr", "en"])
        XCTAssertEqual(LanguageDisplay.device([]), ["en"])
        XCTAssertEqual(LanguageDisplay.app(["fr"]), "fr")
        XCTAssertEqual(LanguageDisplay.app(["en"]), "en")
        XCTAssertEqual(LanguageDisplay.app([]), "en")
    }

    // MARK: Find Online

    private typealias F = FindOnlineFixtures

    func testFindOnlineSearchesInThePickedLanguageAndPutsItFirst() async throws {
        let finder = ScriptedFinder(events: [.found(F.law), .found(F.loi), .found(F.learning), .done(rows: 3)])
        let l = LibraryModel(dependencies: .inMemory(library: storage, finder: finder))
        l.preferredLanguages = ["fr"]
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        XCTAssertEqual(m.language, "fr", "the device's language by default")
        m.query = "Woodland Court"
        m.search()
        try await until({ m.phase == .found })
        XCTAssertEqual(finder.languages, ["fr"])
        XCTAssertEqual(m.rows.map(\.book.title), ["La Loi de Woodland Court", "Law of Woodland Court", "Learning to Play"])
        XCTAssertEqual(m.rows.map(\.isTicked), [true, false, false], "the other language's books are listed, not ticked")
        XCTAssertEqual(m.rows.map(\.isOtherLanguage), [false, true, true])

        m.language = "en"
        try await until({ m.phase == .found && finder.languages.count == 2 })
        XCTAssertEqual(finder.languages, ["fr", "en"], "changing the language searches again")
        XCTAssertEqual(m.rows.first?.book.title, "Law of Woodland Court")
    }

    func testNoBookInThePickedLanguageTicksTheOthers() async throws {
        let finder = ScriptedFinder(events: [.found(F.law), .found(F.learning), .done(rows: 2)])
        let m = FindOnlineModel(finder: finder, query: "Woodland Court", language: "de")
        m.search()
        try await until({ m.phase == .found })
        XCTAssertEqual(m.rows.map(\.isTicked), [true, true], "the rules in another language rather than nothing")
        XCTAssertTrue(m.rows.allSatisfy(\.isOtherLanguage))
    }
}
