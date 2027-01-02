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

    private var toTry: [String] { library.game(id)!.questionsToTry(after: library.sessions.log(id)) }

    func testItsQuestionsAreSuggestedUntilAsked() async throws {
        try addChess()
        XCTAssertEqual(toTry.count, 3)
        library.navigationPath = [.game(id)]
        let v = try XCTUnwrap(library.current)
        let question = toTry[1]
        v.asking.ask(question)
        await until("the question left") { providers.provider.requests.count == 1 }
        XCTAssertEqual(providers.provider.requests.last?.question, question)
        XCTAssertEqual(toTry.count, 3, "not answered yet")
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("answered") { v.session.phase == .done }
        XCTAssertFalse(toTry.contains(question))
        XCTAssertEqual(library.sessions.log(id).sessions.first?.language, "en")
    }

    func testARulebookThatCantBeOpenedSaysSo() async throws {
        var content = library.content
        content.games.append(LibraryFixtures.chess)
        library.apply(content)
        library.navigationPath = [.game(id)]
        await until("gave up") { library.error != nil && library.opening == nil }
        XCTAssertTrue(library.path.isEmpty)
    }

    private func addFiles() throws {
        for b in LibraryFixtures.chess.books { try FixtureRulebook.write(to: storage.url(for: b.fileName)) }
    }

    func testOnlyChessHasQuestions() {
        XCTAssertEqual(LibraryFixtures.games[0].questionsToTry(after: SessionLog(gameID: "x")), [])
        XCTAssertTrue(LibraryFixtures.chess.isUntouchedStarter)
    }
}
