import XCTest
import PDFKit
import AckshuallyCore
@testable import Ackshually

/// Several rulebooks per game (S13) in the app's models: the add-ons played with, the joined document and its page map, a
/// change of the books applying from the next question, an old answer with the books it was about, and book names on
/// cards and the pager. Adding books (S14): `AddRulebooksModelTests`.
@MainActor
final class RulebookSetModelTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!
    private var providers: ScriptedProviders!
    private var library: LibraryModel!
    private let id = Library.sampleFileName
    private let solar = Library.sampleExpansionFileName
    private var route: GameRoute { .game(id) }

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

    /// A tap on the game: its books are joined, then it opens.
    private func open() async throws -> ViewerModel {
        library.navigationPath = [route]
        await eventually("the game opens") { library.current != nil }
        XCTAssertEqual(library.path, [route])
        return try XCTUnwrap(library.current)
    }

    /// Asks `question` and streams `reply` to completion.
    private func answer(_ v: ViewerModel, _ question: String, _ reply: Answer = Fixtures.solarAnswer) async {
        let n = providers.provider.requests.count
        v.session.ask(question)
        await eventually("asked") { providers.provider.requests.count == n + 1 }
        providers.provider.send(contentsOf: ScriptedProvider.events(for: reply))
        await until("answered") { v.session.phase == .done }
    }

    // MARK: Opening

    func testATapJoinsTheBooksInPlay() async throws {
        library.navigationPath = [route]
        XCTAssertTrue(library.path.isEmpty, "pushed once they're joined")
        XCTAssertEqual(library.opening, id, "its row says so meanwhile")
        let v = try await open()
        XCTAssertNil(library.opening)
        XCTAssertEqual(v.rulebook.contents.parts.map(\.title), ["Power plant rush", "Solar Expansion"])
        XCTAssertEqual(v.rulebook.contents.parts.map(\.role), [.core, .addOn])
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6, "both books, one after another")
        XCTAssertEqual(v.rulebook.matcher.pageCount, 6)
        await answer(v, "q")
        XCTAssertEqual(library.sessions.log(id).sessions.first?.books.map(\.fileName), [id, solar], "the question keeps its books")
    }

    func testTheAddOnsPlayedWithAreRemembered() async throws {
        library.toggle(solar, in: id)
        let next = LibraryModel(dependencies: .inMemory(library: storage, providers: providers))
        XCTAssertEqual(next.game(id)?.book(solar)?.ticked, false, "saved")
        library = next
        library.navigationPath = [route]
        let v = try XCTUnwrap(library.current, "one book in play opens at once")
        XCTAssertEqual(v.rulebook.pdf.pageCount, 4)
        XCTAssertFalse(v.rulebook.contents.isJoined)
        XCTAssertEqual(v.rulebook.contents.notInPlay, ["Solar Expansion"], "still named as not in play")
    }

    func testGamesWithOnlyCoreBooksOpenBoth() async throws {
        library.setRole(solar, in: id, to: .core)
        let v = try await open()
        XCTAssertEqual(v.rulebook.contents.parts.map(\.role), [.core, .core])
    }

    // MARK: Changing the books

    /// The game's settings, open over an answer: it stays as it is, and the next question is about the new books.
    func testAnAddOnTakenOutAppliesFromTheNextQuestion() async throws {
        let v = try await open()
        await answer(v, "with solar")
        library.toggle(solar, in: id)
        XCTAssertNotNil(v.session.staged)
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6)
        XCTAssertNotNil(v.session.answer)
        await answer(v, "without")
        XCTAssertEqual(PDFDocument(data: try XCTUnwrap(providers.provider.requests.last).pdf)?.pageCount, 4)
        XCTAssertEqual(providers.provider.requests.last?.history.count, 0)
        XCTAssertEqual(library.sessions.log(id).sessions.count, 2, "other books, another conversation")
    }

    func testTakenOutAndPutBackChangesNothing() async throws {
        let v = try await open()
        await answer(v, "with solar")
        library.toggle(solar, in: id)
        library.toggle(solar, in: id)
        XCTAssertNil(v.session.staged)
        await answer(v, "still with")
        XCTAssertEqual(providers.provider.requests.last?.history.count, 1, "the same conversation")
    }

    /// Its pages and highlights are those of the books it was about; the next question is about those in play.
    func testAnOldAnswerShowsTheBooksItWasAbout() async throws {
        let v = try await open()
        await answer(v, "with solar")
        let old = try XCTUnwrap(v.session.answer?.id)
        library.toggle(solar, in: id)
        await answer(v, "without")
        XCTAssertEqual(v.rulebook.pdf.pageCount, 4)

        library.showAnswer(old, in: id)
        await eventually("the old answer") { v.session.answer?.id == old }
        XCTAssertEqual(v.rulebook.pdf.pageCount, 6)
        await answer(v, "and now")
        let last = try XCTUnwrap(providers.provider.requests.last)
        XCTAssertEqual(PDFDocument(data: last.pdf)?.pageCount, 4)
        XCTAssertEqual(last.history.count, 0)
    }

    func testOpeningAGameWithOtherBooksThanItsLastAnswerIsBlank() async throws {
        let v = try await open()
        await answer(v, "with solar")
        library.navigationPath = []
        library.toggle(solar, in: id)
        _ = try await open()
        XCTAssertNil(library.current?.session.answer)
    }

    /// A book removed changes the document from the next question; the answer on screen stays (with
    /// its document) and the conversation starts again.
    func testRemovingABookAppliesFromTheNextQuestion() async throws {
        let v = try await open()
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
        let v = try await open()
        library.removeBook(solar, from: id)
        await eventually("the new document") { v.rulebook.pdf.pageCount == 4 }
        library.renameGame(id, to: "Power plant rush")
        XCTAssertNil(v.session.staged, "the same books are not staged again")
    }

    func testRenamingABookChangesTheLabelsFromTheNextQuestion() async throws {
        let v = try await open()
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

    func testRowAndTitleTexts() async throws {
        XCTAssertEqual(library.game(id)?.bookCountText, "2 rulebooks")
        let v = try await open()
        XCTAssertEqual(GameHeading(v, in: library), GameHeading(title: "Power plant rush", playing: "With Solar Expansion"))
        library.renameGame(id, to: "Power Plant Rush")
        library.toggle(solar, in: id)
        XCTAssertEqual(GameHeading(v, in: library), GameHeading(title: "Power Plant Rush", playing: "Base game only"))
    }

    func testSettingsListTheBooksAndWhatRemovingEachDoes() throws {
        let c = GameSettingsContent(try XCTUnwrap(library.game(id)))
        XCTAssertEqual(c.books.map(\.title), ["Power plant rush", "Solar Expansion"])
        XCTAssertEqual(c.addOns.map(\.title), ["Solar Expansion"])
        XCTAssertEqual(c.addOns.first?.inPlay, true)
        XCTAssertFalse(c.hasLanguages)
        // #29: removing a book is undoable, so only the game's only book asks first.
        XCTAssertEqual(c.books.map(\.removal), [.none, .undoable], "the last core book stays")
        XCTAssertEqual(GameFixtures.oneBook.books.first?.removal, .asksToDeleteGame)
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
