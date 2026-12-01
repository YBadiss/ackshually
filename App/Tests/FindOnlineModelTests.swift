import XCTest
import AckshuallyCore
@testable import Ackshually

/// Find Online (#57, S15) against a scripted server, one step at a time: found (tick, look) → Download N →
/// processing (each file's steps) → confirm (Create Root / Add N Books to Root) → the game's page. Every button has one
/// meaning; Cancel works at every step. Made-up games and sites only.
@MainActor
final class FindOnlineModelTests: XCTestCase {
    private typealias F = FindOnlineFixtures

    private func until(_ condition: () -> Bool, _ message: String = "timed out") async throws {
        for _ in 0..<600 where !condition() { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertTrue(condition(), message)
    }

    private func library(_ finder: ScriptedFinder, preparation: ScriptedPreparation = ScriptedPreparation(available: true)) -> LibraryModel {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "find-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        return LibraryModel(dependencies: .inMemory(library: storage, suggestions: ScriptedSuggestions(reply: nil),
                                                    preparation: preparation, finder: finder))
    }

    /// From My Games: search, look, Download, steps, confirm; returns the library at step 4.
    private func atConfirm(_ finder: ScriptedFinder, query: String = F.query, from gameID: String? = nil,
                           in existing: LibraryModel? = nil) async throws -> (LibraryModel, FindOnlineModel) {
        let l = existing ?? library(finder)
        l.startFindOnline(from: gameID)
        let m = try XCTUnwrap(l.findOnline)
        m.query = query
        m.search()
        try await until({ m.phase == .found }, "the search finishes")
        m.download()
        try await until({ m.phase == .confirm || m.phase == .allFailed }, "the files are processed")
        return (l, m)
    }

    // MARK: The whole flow

    /// The owner's flow end to end: nothing is downloaded before Download, only the ticked rows are, each goes
    /// through its steps, then one confirm creates the game, closes the sheet and opens its page.
    func testSearchDownloadConfirmCreatesTheGame() async throws {
        let finder = ScriptedFinder(events: F.events)
        let prep = ScriptedPreparation(available: true)
        let l = library(finder, preparation: prep)
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        m.query = F.query
        m.search()
        try await until { m.phase == .found }
        XCTAssertEqual(finder.imported, [], "nothing is downloaded before Download")
        XCTAssertEqual(FindOnlineContent(m).downloadLabel, "Download 3 Books", "the icon's VoiceOver label")
        XCTAssertEqual(FindOnlineContent(m).subtitle, "3 selected", "the count, under the title")

        m.download()
        XCTAssertEqual(m.phase, .processing)
        XCTAssertEqual(FindOnlineContent(m).processingTitle, "Getting 3 Books")
        try await until { m.phase == .confirm }
        XCTAssertEqual(Set(finder.imported), Set([F.law.url, F.learning.url, F.rivers.url]), "only the ticked rows, not the older Law")
        for item in m.items {
            XCTAssertEqual(item.state(.download), .done(FindOnlineModel.megabytes(finder.pdf.count)), item.book.title)
            XCTAssertEqual(item.state(.shrink), .skipped)
            XCTAssertEqual(item.state(.read), .done(nil))
        }

        let stage = try XCTUnwrap(l.foundStage, "step 4")
        let confirm = FoundConfirmContent(stage: stage, games: l.games)
        XCTAssertEqual(confirm.title, "Woodland Court")
        XCTAssertEqual(confirm.confirmLabel, "Create Woodland Court")
        XCTAssertEqual(confirm.subtitle, "New game · 3 books", "what the checkmark does")
        XCTAssertNil(confirm.existingTitle, "no game to add to")
        XCTAssertEqual(confirm.books.map(\.title), ["Law of Woodland Court", "Learning to Play", "Rivers Expansion Rules"])
        XCTAssertEqual(confirm.books.map(\.role), [.core, .core, .addOn])
        XCTAssertEqual(confirm.books[0].reason, "“Law of Woodland Court · page one” · cdn.woodlandgames.example", "the cover text")
        XCTAssertTrue(l.showsFindOnline(from: nil), "still one sheet")
        XCTAssertNil(l.review, "not S14")

        l.confirmFound()
        XCTAssertFalse(l.showsFindOnline(from: nil), "the sheet closes")
        let game = try XCTUnwrap(l.games.first { $0.title == "Woodland Court" })
        XCTAssertEqual(game.books.count, 3)
        XCTAssertEqual(game.books.map(\.role), [.core, .core, .addOn])
        l.findOnlineDismissed()
        XCTAssertEqual(l.navigationPath, [.game(id: game.id)], "on the game's page")
        XCTAssertEqual(prep.uploads, 0, "the server already has them")
        XCTAssertNil(l.findOnline)
    }

    /// The game is in My Games: Add to it is the default (its own titles), Create New Game the other choice.
    func testAMatchingGameIsAddedTo() async throws {
        let books = F.books.map { var b = $0; b.game = "Power Plant Rush"; return b }
        let finder = ScriptedFinder(events: books.map(FindEvent.found) + [.done(rows: books.count)])
        let l2 = library(finder)
        l2.addSample()
        let sample = try XCTUnwrap(l2.games.first)
        XCTAssertEqual(sample.title.lowercased(), "power plant rush", "the sample, as the search names it (any case)")
        let (_, m) = try await atConfirm(finder, query: sample.title, in: l2)
        XCTAssertEqual(m.phase, .confirm)
        var c = FoundConfirmContent(stage: try XCTUnwrap(l2.foundStage), games: l2.games)
        XCTAssertEqual(c.existingTitle, sample.title)
        XCTAssertEqual(c.confirmLabel, "Add 3 Books to \(sample.title)")
        XCTAssertEqual(c.subtitle, "Adding 3 books")
        l2.setFoundCreatesNew(true)
        c = FoundConfirmContent(stage: try XCTUnwrap(l2.foundStage), games: l2.games)
        XCTAssertEqual(c.confirmLabel, "Create Power Plant Rush", "a new game takes the search's name")
        l2.setFoundCreatesNew(false)
        l2.confirmFound()
        XCTAssertEqual(l2.games.count, 1, "no second game")
        XCTAssertEqual(l2.games[0].books.count, 1 + 3)
        l2.findOnlineDismissed()
        XCTAssertEqual(l2.navigationPath, [.game(id: sample.id)])
    }

    /// Find Rulebooks on a game's page: its name pre-filled, the books go to that game.
    func testFromAGamePageTheBooksJoinThatGame() async throws {
        let finder = ScriptedFinder(events: F.events)
        let l = library(finder)
        l.addSample()
        let game = try XCTUnwrap(l.games.first)
        l.startFindOnline(from: game.id)
        XCTAssertEqual(l.findOnline?.query, game.title, "pre-filled")
        l.cancelFindOnline()
        l.findOnlineDismissed()
        _ = try await atConfirm(finder, from: game.id, in: l)
        let c = FoundConfirmContent(stage: try XCTUnwrap(l.foundStage), games: l.games)
        XCTAssertEqual(c.confirmLabel, "Add 3 Books to \(game.title)")
        XCTAssertTrue(l.showsFindOnline(from: game.id))
    }

    func testRolesCanBeChangedBeforeConfirming() async throws {
        let (l, _) = try await atConfirm(ScriptedFinder(events: F.events))
        let rivers = try XCTUnwrap(l.foundStage?.batch.groups.first?.books.last)
        l.setFoundRole(rivers.fileName, .core)
        l.confirmFound()
        XCTAssertEqual(l.games.first?.books.map(\.role), [.core, .core, .core])
    }

    // MARK: Failures

    /// One file fails: the others go on to the confirm step, which says what failed.
    func testSomeFailedTheRestGoOn() async throws {
        let finder = ScriptedFinder(events: F.events, failures: [F.rivers.url: ImportFailure(step: .download, message: "The file is gone from the site")])
        let (l, m) = try await atConfirm(finder)
        XCTAssertEqual(m.phase, .confirm)
        let rivers = try XCTUnwrap(m.items.first { $0.id == F.rivers.id })
        XCTAssertEqual(rivers.state(.download), .failed)
        let c = FoundConfirmContent(stage: try XCTUnwrap(l.foundStage), games: l.games)
        XCTAssertEqual(c.books.count, 2)
        XCTAssertEqual(c.failureNote, "2 of 3 ready · 1 failed: Rivers Expansion Rules (The file is gone from the site)")
        XCTAssertEqual(c.confirmLabel, "Create Woodland Court")
    }

    /// Every file fails: step 3 stays, says why per file, and offers Try Again or Back to Results.
    func testAllFailedThenTryAgainOrBack() async throws {
        let blocked = ImportFailure(step: .download, message: "The site doesn't allow app downloads. Open it in Safari", openInBrowser: true)
        let finder = ScriptedFinder(events: F.events, failures: [F.law.url: blocked, F.learning.url: blocked,
                                                                 F.rivers.url: ImportFailure(step: .read, message: "Couldn't process it. Try again.")])
        let (l, m) = try await atConfirm(finder)
        XCTAssertEqual(m.phase, .allFailed)
        XCTAssertNil(l.foundStage)
        XCTAssertEqual(FindOnlineContent(m).status, "None of them could be added.")
        XCTAssertEqual(m.items.first { $0.id == F.rivers.id }?.state(.read), .failed, "the step it stopped at")
        XCTAssertEqual(m.items.first?.failure?.openInBrowser, true)

        m.retry()
        XCTAssertEqual(m.phase, .processing)
        try await until { m.phase == .allFailed }
        XCTAssertEqual(finder.imported.count, 6, "the failed ones again")
        m.backToResults()
        XCTAssertEqual(m.phase, .found)
        XCTAssertEqual(m.ticked.count, 3, "ticks kept")
        XCTAssertTrue(m.items.isEmpty)
    }

    func testSearchFailuresSayWhatToDo() async throws {
        let m = FindOnlineModel(finder: ScriptedFinder(events: [.found(F.law)], failure: FindError("The search stopped early. Try again.")), query: F.query)
        m.search()
        try await until { if case .failed = m.phase { true } else { false } }
        XCTAssertEqual(m.phase, .failed("The search stopped early. Try again."))
        XCTAssertFalse(m.canDownload, "no Download after a failed search")
        let n = FindOnlineModel(finder: ScriptedFinder(failure: ClaudeAPIError(status: 429, body: "")), query: "x")
        n.search()
        try await until { if case .failed = n.phase { true } else { false } }
        XCTAssertEqual(n.phase, .failed("Today's limit is reached. Try again tomorrow."))
    }

    // MARK: Cancel at every step

    func testCancelWhileSearching() async throws {
        let l = library(ScriptedFinder(events: F.events, pause: .milliseconds(50)))
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        m.query = F.query
        m.search()
        l.cancelFindOnline()
        XCTAssertFalse(l.showsFindOnline(from: nil), "the sheet goes")
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertTrue(m.rows.isEmpty, "the search stopped")
        l.findOnlineDismissed()
        XCTAssertNil(l.findOnline)
        l.startFindOnline()
        XCTAssertTrue(l.showsFindOnline(from: nil), "it opens again")
    }

    func testCancelWhileProcessing() async throws {
        let finder = ScriptedFinder(events: F.events, stepTime: .milliseconds(60))
        let l = library(finder)
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        m.query = F.query
        m.search()
        try await until { m.phase == .found }
        m.download()
        try await until { m.items.contains { $0.state(.download) != .waiting } }
        l.cancelFindOnline()
        XCTAssertFalse(l.showsFindOnline(from: nil))
        try await Task.sleep(for: .milliseconds(600))
        XCTAssertNil(l.foundStage, "nothing staged")
        XCTAssertNotEqual(m.phase, .confirm)
        l.findOnlineDismissed()
        XCTAssertTrue(l.games.isEmpty)
    }

    func testCancelAtConfirmAddsNothing() async throws {
        let prep = ScriptedPreparation(available: true)
        let finder = ScriptedFinder(events: F.events)
        let l = library(finder, preparation: prep)
        _ = try await atConfirm(finder, in: l)
        XCTAssertNotNil(l.foundStage)
        l.cancelFindOnline()
        l.findOnlineDismissed()
        XCTAssertNil(l.foundStage)
        XCTAssertTrue(l.games.isEmpty)
        XCTAssertTrue(l.navigationPath.isEmpty)
        // The scripted books share their bytes, so they're one id on the server.
        try await until({ prep.forgotten == [RulebookServer.id(of: finder.pdf)] }, "the server forgets them")
    }

    // MARK: Small parts

    func testTickingAndLinks() async throws {
        let m = FindOnlineModel(finder: ScriptedFinder(events: F.events + [.found(F.link)]), query: F.query)
        m.search()
        try await until { m.phase == .found }
        XCTAssertEqual(m.rows.map(\.isTicked), [true, false, true, true, false], "the older Law and the link are unticked")
        m.toggle(F.rivers.id)
        m.toggle(F.link.id)
        XCTAssertEqual(m.ticked.map(\.book.title), ["Law of Woodland Court", "Learning to Play"])
        XCTAssertEqual(FindOnlineContent(m).downloadLabel, "Download 2 Books")
        m.toggle(F.law.id)
        m.toggle(F.learning.id)
        XCTAssertFalse(m.canDownload, "Download greyed with nothing ticked")
        XCTAssertEqual(FindOnlineContent(m).downloadLabel, "Download")
        XCTAssertEqual(FindOnlineContent(m).subtitle, "", "nothing selected: no count")
    }

    func testStepLabels() {
        XCTAssertEqual(FindOnlineContent.label(.download, .working(0.4)), "Downloading 40%")
        XCTAssertEqual(FindOnlineContent.label(.shrink, .done("96 MB → 18 MB")), "Shrunk 96 MB → 18 MB")
        XCTAssertEqual(FindOnlineContent.label(.shrink, .skipped), "Shrink not needed")
        XCTAssertEqual(FindOnlineContent.label(.sort, .done("Add-on")), "Add-on")
        XCTAssertEqual(FindOnlineContent.label(.read, .failed), "Read failed")
    }

    func testABigFileShowsItsShrink() async throws {
        let finder = ScriptedFinder(events: F.events, shrinks: [F.law.url: (96_000_000, 18_000_000)])
        let (_, m) = try await atConfirm(finder)
        XCTAssertEqual(m.items.first { $0.id == F.law.id }?.state(.shrink), .done("96 MB → 18 MB"))
    }

    /// Open in Browser shows the row's own URL; never anything the in-app browser can't open.
    func testThePreviewIsTheRowsURL() throws {
        XCTAssertEqual(PreviewPage(F.law)?.url, F.law.url)
        XCTAssertEqual(PreviewPage(F.link)?.url, F.link.url)
        var odd = F.law
        odd.url = URL(string: "ftp://example.com/rules.pdf")!
        XCTAssertNil(PreviewPage(odd))
    }

    func testUnavailableWithoutAServer() {
        XCTAssertFalse(library(ScriptedFinder(available: false)).canFindOnline)
    }
}
