import XCTest
import PDFKit
import AckshuallyCore
@testable import Ackshually

/// Several rulebooks per game (S13) in the app's models: the game page before a session (ticks start from last time,
/// and apply to the next session), the joined document and its page map, a change of the document applying from
/// the next question, and book names on cards and the pager. Adding books (S14): `AddRulebooksModelTests`.
@MainActor
final class RulebookSetModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var providers: ScriptedProviders!
    private var library: LibraryModel!
    private let id = Library.sampleFileName
    private let solar = Library.sampleExpansionFileName
    private var route: GameRoute { .game(id: id) }

    override func setUp() async throws {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "set-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        providers = ScriptedProviders()
        library = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
        library.seedSampleSet()
    }

    /// Joining runs in a detached task: wait in real time, not just main-actor turns.
    private func eventually(_ what: String, timeout: Duration = .seconds(5), file: StaticString = #filePath, line: UInt = #line,
                            _ condition: () -> Bool) async {
        let clock = ContinuousClock(), end = clock.now + timeout
        while clock.now < end {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(10))
        }
        XCTFail("timed out waiting for \(what)", file: file, line: line)
    }

    /// My Games → the game's page → Start Session.
    private func start() async throws -> ViewerModel {
        library.navigationPath = [route]
        library.startSession(id)
        await eventually("the session opens") { library.current != nil }
        let session = try XCTUnwrap(library.sessions.ongoing(id))
        XCTAssertEqual(library.path, [route, .session(gameID: id, id: session.id)], "the viewer sits above the game's page")
        return try XCTUnwrap(library.current)
    }

    // MARK: Opening

    /// Tapping a game pushes its page (S13), nothing else: no sheet, no viewer yet (#47).
    func testTappingAGamePushesItsPageOnly() {
        library.navigationPath = [route]
        XCTAssertEqual(library.path, [route])
        XCTAssertNil(library.current, "no viewer until a session starts")
        XCTAssertNil(library.sessions.ongoing(id))
    }

    func testStartSessionOpensTheTickedBooksJoined() async throws {
        let v = try await start()
        XCTAssertEqual(v.rulebook.contents.parts.map(\.title), ["Power plant rush", "Solar Expansion"])
        XCTAssertEqual(v.rulebook.contents.parts.map(\.role), [.core, .addOn])
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6, "both books, one after another")
        XCTAssertEqual(v.rulebook.matcher.pageCount, 6)
        XCTAssertEqual(library.sessions.ongoing(id)?.books.map(\.fileName), [id, solar], "the session records its books")
    }

    func testTheTicksAreSavedAndStartFromLastTime() async throws {
        library.toggle(solar, in: id)
        let next = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
        XCTAssertEqual(next.game(id)?.book(solar)?.ticked, false, "the ticks are saved")
        library = next
        library.navigationPath = [route]
        library.startSession(id)
        let v = try XCTUnwrap(library.current, "one book in play opens at once")
        XCTAssertEqual(v.rulebook.pdf.pageCount, 4)
        XCTAssertFalse(v.rulebook.contents.isJoined)
        XCTAssertEqual(v.rulebook.contents.notInPlay, ["Solar Expansion"], "still named as not in play")
    }

    func testGamesWithOnlyCoreBooksOpenBoth() async throws {
        library.setRole(solar, in: id, to: .core)
        _ = try await start()
        XCTAssertEqual(library.current?.rulebook.contents.parts.map(\.role), [.core, .core])
    }

    func testBackAndContinueKeepsTheAnswer() async throws {
        let v = try await start()
        v.present(LiveAnswer(question: "q", answer: Fixtures.solarAnswer), phase: .done)
        library.navigationPath = [route]
        XCTAssertNil(library.current, "back on the game page")
        let session = try XCTUnwrap(library.sessions.ongoing(id))
        library.open(id, session.id)
        XCTAssertTrue(library.current === v, "Continue resumes the same viewer (and its answer)")
        XCTAssertNotNil(v.session.answer)
    }

    // MARK: Changing the books

    /// Ticking on the game page is for the next session: the ongoing one keeps the books it started with (S12).
    func testTicksDuringASessionApplyToTheNextOne() async throws {
        let v = try await start()
        library.toggle(solar, in: id)
        try await Task.sleep(for: .milliseconds(100))
        XCTAssertNil(v.session.staged, "the ongoing session keeps its books")
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6)
        library.navigationPath = [route]
        library.startSession(id)
        XCTAssertEqual(library.current?.rulebook.pdf.pageCount, 4, "the next session plays without it")
        XCTAssertFalse(library.current === v)
    }

    /// A book removed mid-session changes the document from the next question; the answer on screen stays (with
    /// its document) and the conversation starts again.
    func testRemovingABookAppliesFromTheNextQuestion() async throws {
        let v = try await start()
        await ask(v, "battery with solar?", providers.provider)
        let first = try XCTUnwrap(providers.provider.requests.last)
        XCTAssertEqual(first.contents?.parts.map(\.title), ["Power plant rush", "Solar Expansion"], "the table of contents goes out")
        XCTAssertEqual(PDFDocument(data: first.pdf)?.pageCount, 6)
        providers.provider.send(contentsOf: ScriptedProvider.events(for: Fixtures.solarAnswer))
        await until("answered") { v.session.phase == .done }
        XCTAssertEqual(v.session.turns.count, 1)

        library.removeBook(solar, from: id)
        XCTAssertNotNil(v.session.staged)
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6, "the answer on screen keeps its document")
        XCTAssertNotNil(v.session.answer)

        await ask(v, "and without solar?", providers.provider)
        let second = try XCTUnwrap(providers.provider.requests.last)
        XCTAssertEqual(PDFDocument(data: second.pdf)?.pageCount, 4, "the next question uses the new books")
        XCTAssertTrue(second.history.isEmpty, "a new document starts a new conversation")
        XCTAssertEqual(v.rulebook.pdf.pageCount, 4, "and the viewer shows them")
        XCTAssertNil(v.session.staged)
    }

    func testWithNothingOnScreenTheNewBooksShowRightAway() async throws {
        let v = try await start()
        library.removeBook(solar, from: id)
        await eventually("the new document") { v.rulebook.pdf.pageCount == 4 }
        library.renameGame(id, to: "Power plant rush")
        XCTAssertNil(v.session.staged, "the same books are not staged again")
    }

    func testRenamingABookChangesTheLabelsFromTheNextQuestion() async throws {
        let v = try await start()
        library.renameBook(solar, in: id, to: "Solar")
        await eventually("renamed") { v.rulebook.contents.parts.last?.title == "Solar" }
        XCTAssertEqual(v.rulebook.contents.reference(for: 6).label, "Solar p.2")
    }

    // MARK: Book names on screen

    func testCardsHeaderAndPagerNameTheBookWithSeveralBooks() throws {
        let v = Fixtures.setModel(card: 1)
        let card = try XCTUnwrap(v.navigator.cardItems[safe: 1])
        guard case .step(_, _, let pages, _, _) = card.content else { return XCTFail("a step card") }
        XCTAssertEqual(pages.map(\.label), ["Solar Expansion p.2", "Power Plant Rush p.3"])
        XCTAssertEqual(v.navigator.header?.pages.label, "Power Plant Rush p.3, p.4; Solar Expansion p.2")
        XCTAssertEqual(v.navigator.stepRows[1].pages.label, "Power Plant Rush p.3; Solar Expansion p.2")
        XCTAssertEqual(v.highlightChrome?.location, "Solar Expansion p.2", "the pager names the book")
        XCTAssertEqual(v.highlightChrome?.evidenceCount, 2)
        let reports = try XCTUnwrap(v.answerDetails?.evidence)
        XCTAssertEqual(reports.map(\.location), ["Power Plant Rush p.4", "Solar Expansion p.2", "Power Plant Rush p.3", "Solar Expansion p.2"],
                       "Answer Details names the book too")
        XCTAssertEqual(reports[1].page, 6, "and keeps the page of the sent document for debugging")
    }

    func testOneBookKeepsPlainPageLabels() throws {
        let v = Fixtures.model()
        v.navigator.selectStep(1)
        guard case .step(_, _, let pages, _, _)? = v.navigator.cardItems.first?.content else { return XCTFail("a step card") }
        XCTAssertEqual(pages.map(\.label), ["p.3"])
        XCTAssertNil(v.highlightChrome?.location)
        XCTAssertEqual(v.answerDetails?.evidence.first?.location, "p.3")
    }

    func testGoToBookJumpsToTheFirstPageOfTheBook() {
        let v = Fixtures.setModel()
        v.showBook(1)
        XCTAssertEqual(v.pdfFocus.focus?.highlight.page, 5, "Solar Expansion starts on page 5 of the joined document")
        XCTAssertEqual(v.pdfFocus.focus?.zoom, .page)
        XCTAssertTrue(v.pdfFocus.userMovedPDF, "it stays there when the sheet moves")
        v.showBook(7)
        XCTAssertEqual(v.pdfFocus.focus?.highlight.page, 5, "no such book: nothing moves")
    }

    // MARK: Editing the books

    func testRemoveKeepsTheLastCoreBookAndDeletesTheFile() async throws {
        library.removeBook(id, from: id)
        XCTAssertNotNil(library.game(id)?.book(id), "the last core book can't be removed")
        library.removeBook(solar, from: id)
        XCTAssertNil(library.game(id)?.book(solar))
        await eventually("the file is deleted") { !FileManager.default.fileExists(atPath: storage.url(for: solar).path) }
        XCTAssertFalse(library.game(id)?.hasAddOns ?? true)
    }

    func testRowAndTitleTexts() throws {
        XCTAssertEqual(library.game(id)?.bookCountText, "2 rulebooks")
        let game = try XCTUnwrap(library.game(id))
        let session = library.sessions.start(game)
        let info = ViewerSessionInfo(game: game, session: session, log: library.sessions.log(id))
        XCTAssertEqual(info.gameTitle, "Power plant rush", "#37: the game is the title")
        XCTAssertEqual(info.subtitle, "Solar Expansion", "and the add-ons in play the subtitle")
        library.renameGame(id, to: "Power Plant Rush")
        XCTAssertEqual(library.game(id)?.title, "Power Plant Rush")
    }

    func testGamePageContentListsCoreAndAddOns() throws {
        let c = GamePageContent(try XCTUnwrap(library.game(id)), sessions: library.sessions.log(id))
        XCTAssertEqual(c.core.map(\.title), ["Power plant rush"])
        XCTAssertEqual(c.core.first?.isLastCore, true)
        XCTAssertEqual(c.addOns.map(\.title), ["Solar Expansion"])
        XCTAssertEqual(c.addOns.first?.inPlay, true)
        XCTAssertEqual(c.startFooter, "Core books are always in play. Tick the add-ons on the table tonight.")
        XCTAssertNil(GamePageFixtures.oneBook.startFooter, "nothing to tick: no footer")
    }

    /// #29: removing a book is undoable, so only the game's only book asks first (it deletes the game); the
    /// last core book of a game with add-ons can't be removed.
    func testWhichRowsRemoveAndWhichAsk() throws {
        let c = GamePageContent(try XCTUnwrap(library.game(id)), sessions: library.sessions.log(id))
        let core = try XCTUnwrap(c.core.first), solar = try XCTUnwrap(c.addOns.first)
        XCTAssertEqual(core.removal, .none, "the last core book stays")
        XCTAssertEqual(solar.removal, .undoable, "an add-on goes at once, with Undo")
        let only = try XCTUnwrap(GamePageFixtures.oneBook.core.first)
        XCTAssertEqual(only.removal, .asksToDeleteGame, "the only book asks: it deletes the game")
    }

    func testBookTitleDropsTheGameName() {
        let game = LibraryEntry(fileName: "root.pdf", title: "Root", added: .now, lastOpened: .now)
        XCTAssertEqual(LibraryModel.bookTitle("Root riverfolk learning", in: game), "Riverfolk learning")
        XCTAssertEqual(LibraryModel.bookTitle("Root: Underworld", in: game), "Underworld")
        XCTAssertEqual(LibraryModel.bookTitle("Rootbotics", in: game), "Rootbotics")
        XCTAssertEqual(LibraryModel.bookTitle("Root", in: game), "Root")
    }

    func testHighlightsOfTheOldDocumentAreDropped() {
        let store = HighlightStore(place: { Highlight(page: $0.page, kind: .wholePage) })
        let e = Evidence(page: 4, quote: "q")
        store.placeNow(e)
        XCTAssertNotNil(store[e])
        store.reset(place: { Highlight(page: $0.page, kind: .wholePage) })
        XCTAssertNil(store[e])
    }
}
