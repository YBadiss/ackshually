import XCTest
import AckshuallyCore
@testable import Ackshually

/// Languages (#102), app side: a game is played in one of its languages, with that language's books; the one picked is
/// remembered and kept with the questions; the server's detection fills unknown books (never one
/// the user set). "Root" here is the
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

    private func frenchLibrary(preparation: ScriptedPreparation = ScriptedPreparation()) -> LibraryModel {
        let l = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders(), preparation: preparation))
        l.preferredLanguages = ["fr", "en"]
        l.seedTwoLanguages()
        return l
    }

    private var rootID: String { Library.sampleFileName }

    private func settings(_ l: LibraryModel) throws -> GameSettingsContent {
        GameSettingsContent(try XCTUnwrap(l.game(rootID)), preferred: l.preferredLanguages)
    }

    // MARK: The books of a language

    func testSettingsOfferTheLanguages() throws {
        let l = frenchLibrary()
        XCTAssertEqual(try settings(l).languages, ["en", "fr"])
        XCTAssertEqual(try settings(l).language, "fr")
        XCTAssertTrue(try settings(l).hasLanguages)
        l.setPlayLanguage(rootID, "en")
        XCTAssertEqual(try settings(l).language, "en")
        XCTAssertEqual(GameFixtures.twoLanguages.addOns.map(\.title), ["La Rivière", "FAQ and Errata (2024)"], "those of the language, and of every one")
    }

    func testAGameOpensWithItsLanguagesBooks() throws {
        let l = frenchLibrary()
        l.navigationPath = [.game(rootID)]
        XCTAssertEqual(l.current?.rulebook.fileNames, ["loi-de-root.pdf"])
        l.navigationPath = []
        l.setPlayLanguage(rootID, "en")
        l.navigationPath = [.game(rootID)]
        let game = try XCTUnwrap(l.game(rootID))
        XCTAssertEqual(game.booksInPlay.map(\.fileName), [Library.sampleFileName])
        XCTAssertNotNil(l.current?.session.staged, "still open: from the next question")

        // A question asked in French, shown again, is still about the French book.
        let french = GameSession(books: game.books, language: "fr")
        XCTAssertEqual(game.playing(french).booksInPlay.map(\.fileName), ["loi-de-root.pdf"])
    }

    func testTheMicrophoneListensInTheAppsLanguage() async throws {
        let l = frenchLibrary()
        l.navigationPath = [.game(rootID)]
        await l.tuneEar(for: try XCTUnwrap(l.current))
        XCTAssertEqual(l.ear.context.language, LanguageDisplay.app(), "the one it answers in")
        XCTAssertEqual(l.ear.context.terms.first, "Root")
    }

    func testAGameNeverOpenedStartsInTheDevicesLanguage() throws {
        _ = frenchLibrary()
        var index = storage.loadIndex()
        index.setPlayLanguage(rootID, nil)
        storage.save(index)
        let fresh = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        fresh.preferredLanguages = ["de", "en"]
        fresh.navigationPath = [.game(rootID)]
        XCTAssertEqual(fresh.game(rootID)?.playLanguage, "en", "no German books: the game's first language the device knows")
    }

    func testAGameInOneLanguageHasNoPicker() throws {
        let l = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        l.seedSampleSet()
        l.setBookLanguage(Library.sampleFileName, in: rootID, to: "en")
        XCTAssertFalse(try settings(l).hasLanguages)
        XCTAssertEqual(try settings(l).books.filter(\.inPlay).count, 2, "a book of unknown language plays in every language")
    }

    func testQuestionsFromBeforeLanguagesKeepEveryBook() throws {
        let game = try XCTUnwrap(frenchLibrary().game(rootID))
        XCTAssertEqual(game.playing(GameSession(books: game.books)).booksInPlay.count, 2, "no language: nothing is filtered out")
    }

    // MARK: Detection and overrides

    func testOpeningAGameAsksTheServerForUnknownLanguagesOnly() async throws {
        let prep = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .none, language: "de")])
        let l = frenchLibrary(preparation: prep)
        l.setBookLanguage("loi-de-root.pdf", in: rootID, to: nil)
        l.navigationPath = [.game(rootID)]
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
}
