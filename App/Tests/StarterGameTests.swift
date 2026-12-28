import XCTest
import AckshuallyCore
@testable import Ackshually

/// Chess, the game an account starts with: it arrives with the first sync, and its questions are asked at a tap.
@MainActor
final class StarterGameTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var providers: ScriptedProviders!
    private var library: LibraryModel!
    private let id = StarterGame.id

    override func setUp() async throws {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "starter-\(UUID().uuidString)", directoryHint: .isDirectory))
        providers = ScriptedProviders()
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
        library.preferredLanguages = ["en"]
    }

    /// Chess with the made-up rulebook's pages.
    private func addChess() throws {
        try addFiles()
        var content = library.content
        content.games.append(LibraryFixtures.chess)
        library.apply(content)
    }

    private var page: GamePageContent {
        GamePageContent(library.game(id)!, sessions: library.sessions.log(id), preferred: ["en"])
    }

    func testATapStartsASessionAndAsksOnce() async throws {
        try addChess()
        XCTAssertEqual(page.toTry.count, 3)
        library.navigationPath = [.game(id: id)]
        let question = page.toTry[1]
        library.ask(question, in: id)
        await until("asking") { library.current?.session.isBusy == true }
        let v = try XCTUnwrap(library.current)
        XCTAssertEqual(v.session.answer?.question, question)
        XCTAssertEqual(library.sessions.ongoing(id)?.language, "en")
        await until("the question left") { providers.provider.requests.count == 1 }
        XCTAssertEqual(providers.provider.requests.last?.question, question)
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("answered") { v.session.phase == .done }
        XCTAssertFalse(page.toTry.contains(question), "asked: no longer suggested")

        // Back and Continue: the answer, not the question again.
        library.navigationPath = [.game(id: id)]
        let session = try XCTUnwrap(library.sessions.ongoing(id)?.id)
        library.open(id, session)
        XCTAssertEqual(v.session.phase, .done)

        // The next one stays in the same session.
        library.navigationPath = [.game(id: id)]
        library.ask(page.toTry[0], in: id)
        await until("asking again") { v.session.isBusy }
        await until("it left too") { providers.provider.requests.count == 2 }
        XCTAssertEqual(library.sessions.ongoing(id)?.id, session)
        XCTAssertEqual(library.sessions.log(id).sessions.count, 1)
    }

    /// A rulebook that can't be opened: the question isn't asked in the next session that does open.
    func testAQuestionWhoseBooksDontOpenIsForgotten() async throws {
        var content = library.content
        content.games.append(LibraryFixtures.chess)
        library.apply(content)
        library.ask("Is stalemate a win?", in: id)
        await until("gave up") { library.error != nil && library.opening == nil }
        try addFiles()
        library.open(id, try XCTUnwrap(library.sessions.ongoing(id)?.id))
        await until("opened") { library.current != nil }
        XCTAssertNil(library.current?.session.answer)
    }

    private func addFiles() throws {
        for b in LibraryFixtures.chess.books { try FixtureRulebook.write(to: storage.url(for: b.fileName)) }
    }

    func testOnlyChessHasQuestions() {
        XCTAssertEqual(LibraryFixtures.games[0].questionsToTry(after: SessionLog(gameID: "x")), [])
        XCTAssertTrue(LibraryFixtures.chess.isUntouchedStarter)
    }
}
