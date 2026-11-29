import XCTest
import AckshuallyCore
@testable import Ackshually

/// Find Online (#57, S15) against a scripted server: rows stream in ticked when official and current, Add N downloads
/// only the ticked ones (each row's failure shows on it), and the books reach the review (S14) under their game,
/// never uploaded again. Made-up games and sites only.
@MainActor
final class FindOnlineModelTests: XCTestCase {
    private typealias F = FindOnlineFixtures

    private func until(_ condition: () -> Bool, _ message: String = "timed out") async throws {
        for _ in 0..<500 where !condition() { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertTrue(condition(), message)
    }

    private func searched(_ finder: ScriptedFinder, query: String = F.query) async throws -> FindOnlineModel {
        let m = FindOnlineModel(finder: finder, query: query)
        m.search()
        try await until({ m.phase == .done }, "the search finishes")
        return m
    }

    func testRowsStreamInTickedWhenOfficialAndCurrent() async throws {
        let finder = ScriptedFinder(events: F.events + [.found(F.link)])
        let m = try await searched(finder, query: "  Woodland Court with Rivers ")
        XCTAssertEqual(finder.queries, ["Woodland Court with Rivers"], "trimmed")
        XCTAssertEqual(m.rows.map(\.book.title), ["Law of Woodland Court", "Law of Woodland Court", "Learning to Play", "Rivers Expansion Rules", "Moonlit Harbour"])
        XCTAssertEqual(m.rows.map(\.isTicked), [true, false, true, true, false], "the older Law and the link are unticked")
        XCTAssertEqual(m.gameName, "Woodland Court", "the search's name for the game, not the query")
        XCTAssertEqual(FindOnlineContent(m).addTitle, "Add 3")
    }

    func testProgressShowsWhatTheSearchIsDoing() async throws {
        let m = FindOnlineModel(finder: ScriptedFinder(events: F.events, pause: .milliseconds(30)), query: F.query)
        m.search()
        try await until { if case .searching(let d) = m.phase { d == "woodlandgames.example" } else { false } }
        XCTAssertEqual(FindOnlineContent(m).status, "Reading woodlandgames.example…")
        XCTAssertEqual(FindOnlineContent(phase: .searching("woodland court rulebook"), rows: []).status, "Searching “woodland court rulebook”…")
        m.cancel()
    }

    func testFailuresSayWhatToDo() async throws {
        var m = FindOnlineModel(finder: ScriptedFinder(events: [.found(F.law)], failure: FindError("The search stopped early. Try again.")), query: F.query)
        m.search()
        try await until { if case .failed = m.phase { true } else { false } }
        XCTAssertEqual(m.phase, .failed("The search stopped early. Try again."))
        XCTAssertEqual(m.rows.count, 1, "what came in stays")

        m = FindOnlineModel(finder: ScriptedFinder(failure: ClaudeAPIError(status: 429, body: "")), query: "x")
        m.search()
        try await until { if case .failed = m.phase { true } else { false } }
        XCTAssertEqual(m.phase, .failed("Today's limit is reached. Try again tomorrow."))
        XCTAssertEqual(FindOnlineContent(phase: .done, rows: []).status,
                       "No official rulebooks found. Check the name, or add the PDF yourself.")
    }

    func testTickingAndLinks() async throws {
        let m = try await searched(ScriptedFinder(events: F.events + [.found(F.link)]))
        m.toggle(F.rivers.id)
        m.toggle(F.oldLaw.id)
        m.toggle(F.link.id)
        XCTAssertEqual(m.ticked.map(\.book.title), ["Law of Woodland Court", "Law of Woodland Court", "Learning to Play"])
        XCTAssertFalse(m.rows.last!.isTicked, "a link can't be ticked")
    }

    /// Add N: one download per ticked row, nothing else; then the books are ready for the review.
    func testAddDownloadsOnlyTickedRows() async throws {
        let finder = ScriptedFinder(events: F.events)
        let m = try await searched(finder)
        m.add()
        try await until { m.finished != nil }
        XCTAssertEqual(Set(finder.fetched), Set([F.law.url, F.learning.url, F.rivers.url]), "never the unticked older version")
        let done = try XCTUnwrap(m.finished)
        XCTAssertEqual(done.game, "Woodland Court")
        XCTAssertEqual(done.files.map(\.role), [.core, .core, .addOn])
        for f in done.files { XCTAssertTrue(FileManager.default.fileExists(atPath: f.url.path), f.title) }
        m.discardCopies()
        for f in done.files { XCTAssertFalse(FileManager.default.fileExists(atPath: f.url.path)) }
    }

    /// A row that fails shows why and is unticked; Add again goes on with the others, without downloading them twice.
    func testAFailedDownloadShowsOnItsRow() async throws {
        let finder = ScriptedFinder(events: F.events, failures: [F.learning.url: FindError("The site doesn't allow app downloads. Open it in Safari", openInBrowser: true)])
        let m = try await searched(finder)
        m.add()
        try await until { m.phase == .done }
        XCTAssertNil(m.finished, "the user sees the failure first")
        let row = try XCTUnwrap(m.rows.first { $0.id == F.learning.id })
        XCTAssertEqual(row.download, .failed("The site doesn't allow app downloads. Open it in Safari", openInBrowser: true))
        XCTAssertFalse(row.isTicked)
        XCTAssertEqual(FindOnlineContent(m).addTitle, "Add 2")
        m.add()
        try await until { m.finished != nil }
        XCTAssertEqual(m.finished?.files.map(\.title), ["Law of Woodland Court", "Rivers Expansion Rules"])
        XCTAssertEqual(finder.fetched.count, 3, "the downloaded ones aren't fetched again")
        m.discardCopies()
    }

    func testCancelStopsAndRemovesTheCopies() async throws {
        let finder = ScriptedFinder(events: F.events, downloadTime: .milliseconds(200))
        let m = try await searched(finder)
        m.add()
        try await until { m.rows.contains { $0.download == .done } || m.rows.contains { if case .loading = $0.download { true } else { false } } }
        m.cancel()
        try await Task.sleep(for: .milliseconds(300))
        XCTAssertNil(m.finished)
    }

    // MARK: Into the review (S14)

    private func library(_ finder: ScriptedFinder, preparation: ScriptedPreparation = ScriptedPreparation(available: true)) -> LibraryModel {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "find-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        return LibraryModel(dependencies: .inMemory(library: storage, suggestions: ScriptedSuggestions(reply: nil),
                                                    preparation: preparation, finder: finder))
    }

    /// From My Games: the books open the review as one new game, with the search's roles and where each came from;
    /// they're never uploaded (the server downloaded them).
    func testFoundBooksOpenTheReviewGrouped() async throws {
        let prep = ScriptedPreparation(available: true)
        let l = library(ScriptedFinder(events: F.events), preparation: prep)
        XCTAssertTrue(l.canFindOnline)
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        XCTAssertEqual(m.query, "")
        m.query = F.query
        m.search()
        try await until { m.phase == .done }
        m.add()
        try await until { m.finished != nil }
        l.findOnlineDismissed()
        XCTAssertNil(l.findOnline)
        let review = try XCTUnwrap(l.review)
        XCTAssertEqual(review.origin, .found)
        XCTAssertNil(review.preferredGameID, "shown from My Games")
        XCTAssertEqual(review.groups.count, 1)
        let group = review.groups[0]
        XCTAssertEqual(group.name, "Woodland Court")
        XCTAssertTrue(group.isNew)
        XCTAssertEqual(group.books.map(\.title), ["Law of Woodland Court", "Learning to Play", "Rivers Expansion Rules"])
        XCTAssertEqual(group.books.map(\.role), [.core, .core, .addOn])
        XCTAssertEqual(group.books.first?.reason, "From cdn.woodlandgames.example")
        XCTAssertEqual(prep.uploads, 0, "already on the server")
        XCTAssertEqual(AddRulebooksContent(batch: review, games: l.games).note,
                       "Downloaded from the publishers' sites. Check the games and kinds before adding.")
        l.confirmReview()
        XCTAssertEqual(l.games.first { $0.title == "Woodland Court" }?.books.count, 3)
    }

    /// Find Rulebooks on a game's page: its name pre-filled, and the books join that game (titles without its name).
    func testFindRulebooksFromAGamePageJoinsThatGame() async throws {
        let l = library(ScriptedFinder(events: F.events))
        l.addSample()
        let game = try XCTUnwrap(l.games.first)
        l.startFindOnline(from: game.id)
        let m = try XCTUnwrap(l.findOnline)
        XCTAssertEqual(m.query, game.title, "pre-filled")
        XCTAssertEqual(m.gameID, game.id)
        m.search()
        try await until { m.phase == .done }
        m.add()
        try await until { m.finished != nil }
        l.findOnlineDismissed()
        let review = try XCTUnwrap(l.review)
        XCTAssertEqual(review.preferredGameID, game.id, "the review shows on that page")
        XCTAssertEqual(review.groups.map(\.target), [.existing(game.id)])
    }

    /// Cancel or a swipe down: nothing reaches the review.
    func testClosingWithoutAddLeavesNoReview() async throws {
        let l = library(ScriptedFinder(events: F.events))
        l.startFindOnline()
        l.findOnline?.query = F.query
        l.findOnline?.search()
        l.cancelFindOnline()
        l.findOnlineDismissed()
        XCTAssertNil(l.review)
        XCTAssertNil(l.findOnline)
    }

    /// Owner's TestFlight report: Cancel did nothing. Cancel (and a swipe down, and the close after Add) sets the
    /// sheet's binding to false, which must hide the sheet and stop the search; the downloads go to S14 only from
    /// `findOnlineDismissed`.
    func testCancelClosesTheSheetAndStopsTheSearch() async throws {
        let finder = ScriptedFinder(events: F.events, pause: .milliseconds(50))
        let l = library(finder)
        l.startFindOnline()
        XCTAssertTrue(l.showsFindOnline(from: nil))
        XCTAssertFalse(l.showsFindOnline(from: "some-game"), "not over a game page")
        let m = try XCTUnwrap(l.findOnline)
        m.query = F.query
        m.search()
        l.cancelFindOnline()
        XCTAssertFalse(l.showsFindOnline(from: nil), "the sheet goes away")
        try await Task.sleep(for: .milliseconds(200))
        XCTAssertTrue(m.rows.isEmpty, "the search stopped")
        l.findOnlineDismissed()
        XCTAssertNil(l.findOnline)
        XCTAssertNil(l.review)
        l.startFindOnline()
        XCTAssertTrue(l.showsFindOnline(from: nil), "it opens again")
    }

    /// Add's close goes the same way: the sheet hides, then the books reach S14 once it's gone.
    func testClosingAfterAddHandsTheBooksOn() async throws {
        let l = library(ScriptedFinder(events: F.events))
        l.startFindOnline()
        let m = try XCTUnwrap(l.findOnline)
        m.query = F.query
        m.search()
        try await until { m.phase == .done }
        m.add()
        try await until { m.finished != nil }
        l.cancelFindOnline()
        XCTAssertFalse(l.showsFindOnline(from: nil))
        l.findOnlineDismissed()
        XCTAssertEqual(l.review?.groups.first?.books.count, 3, "the downloads aren't thrown away")
    }

    /// Open in Browser shows the row's own URL: the PDF for a direct link, the page for a link row; never anything
    /// the in-app browser can't open.
    func testThePreviewIsTheRowsURL() throws {
        XCTAssertEqual(PreviewPage(F.law)?.url, F.law.url)
        XCTAssertEqual(PreviewPage(F.link)?.url, F.link.url, "a link row opens its page")
        var odd = F.law
        odd.url = URL(string: "ftp://example.com/rules.pdf")!
        XCTAssertNil(PreviewPage(odd))
    }

    func testUnavailableWithoutAServer() {
        let l = library(ScriptedFinder(available: false))
        XCTAssertFalse(l.canFindOnline)
    }
}
