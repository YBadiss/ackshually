import XCTest
import AckshuallyCore
@testable import Ackshually

/// Search the Web and Paste a Link (replace Find Online, 2026-12-05): the search page in the app's language, links
/// found in pasted text, the download on the device and its errors, and the downloaded PDF going into the usual review
/// for the right game.
@MainActor
final class LinkImportModelTests: XCTestCase {
    private func until(_ condition: () -> Bool, _ message: String = "timed out") async throws {
        for _ in 0..<600 where !condition() { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertTrue(condition(), message)
    }

    // MARK: Search the Web

    func testSearchOpensTheBrowserOnTheGamesRulesInTheAppsLanguage() throws {
        let fr = LinkImportModel(downloader: ScriptedDownloader(), language: "fr")
        fr.askToSearch(game: "Root", gameID: "root")
        XCTAssertEqual(fr.prompt, .search(game: "Root", gameID: "root"), "a game page pre-fills its name")
        fr.search("Root", gameID: "root")
        XCTAssertNil(fr.prompt)
        let page = try XCTUnwrap(fr.page)
        XCTAssertEqual(page.gameID, "root")
        let items = URLComponents(url: page.url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        XCTAssertEqual(items.first { $0.name == "q" }?.value, "Root règles pdf")
        XCTAssertEqual(items.first { $0.name == "hl" }?.value, "fr")
        XCTAssertEqual(page.url.scheme, "https")

        let en = LinkImportModel(downloader: ScriptedDownloader(), language: "en")
        en.askToSearch()
        XCTAssertEqual(en.prompt, .search(game: "", gameID: nil), "My Games asks which game")
        en.search("  Woodland Court ", gameID: nil)
        XCTAssertEqual(URLComponents(url: try XCTUnwrap(en.page).url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value,
                       "Woodland Court rules pdf")
    }

    func testAnEmptyGameNameOpensNothing() {
        let m = LinkImportModel(downloader: ScriptedDownloader())
        m.search("   ", gameID: nil)
        XCTAssertNil(m.page)
    }

    func testAddingFromTheBrowserDownloadsThePageOnScreen() async throws {
        let downloader = ScriptedDownloader()
        let m = LinkImportModel(downloader: downloader)
        var received: [(URL, String?)] = []
        m.onDownloaded = { received.append(($0, $1)) }
        m.search("Root", gameID: "root")
        let pdf = URL(string: "https://ledergames.com/wp-content/uploads/Root_Law.pdf")!
        m.addFromBrowser(pdf, gameID: "root")
        XCTAssertNil(m.page, "the browser has closed")
        try await until({ !received.isEmpty })
        XCTAssertEqual(downloader.requested, [pdf])
        XCTAssertEqual(received.first?.1, "root")
        XCTAssertEqual(received.first?.0.lastPathComponent, "Root_Law.pdf")
        XCTAssertNil(m.download)
    }

    // MARK: Paste a Link

    func testFindsTheLinkInPastedText() {
        XCTAssertEqual(LinkImportModel.link(in: " https://example.com/rules.pdf ")?.absoluteString, "https://example.com/rules.pdf")
        XCTAssertEqual(LinkImportModel.link(in: "Here are the rules: https://example.com/a%20b.pdf, enjoy")?.absoluteString,
                       "https://example.com/a%20b.pdf")
        XCTAssertEqual(LinkImportModel.link(in: "example.com/rules.pdf")?.host(), "example.com")
        XCTAssertEqual(LinkImportModel.link(in: "http://example.com/rules.pdf")?.scheme, "https", "the app only loads secure pages")
        XCTAssertEqual(LinkImportModel.link(in: "http://127.0.0.1:8080/r.pdf")?.scheme, "http", "except this Mac's stub")
        XCTAssertNil(LinkImportModel.link(in: "Root rules"))
        XCTAssertNil(LinkImportModel.link(in: "ftp://example.com/rules.pdf"))
        XCTAssertNil(LinkImportModel.link(in: ""))
    }

    func testTextWithoutALinkSaysSo() {
        let downloader = ScriptedDownloader()
        let m = LinkImportModel(downloader: downloader)
        m.askForLink(gameID: "root")
        XCTAssertEqual(m.prompt, .link(gameID: "root"))
        m.add(link: "the rules of Root", gameID: "root")
        XCTAssertNil(m.prompt)
        XCTAssertNotNil(m.error)
        XCTAssertNil(m.download)
        XCTAssertTrue(downloader.requested.isEmpty)
    }

    func testShowsTheSiteWhileDownloadingAndCancelStopsIt() async throws {
        let m = LinkImportModel(downloader: ScriptedDownloader(delay: .seconds(30)))
        var received = 0
        m.onDownloaded = { _, _ in received += 1 }
        m.add(link: "https://www.ledergames.com/rules.pdf", gameID: nil)
        XCTAssertEqual(m.download?.host, "ledergames.com")
        try await until({ m.download?.fraction == 0.5 })
        m.askForLink()
        XCTAssertNil(m.prompt, "one download at a time")
        m.cancelDownload()
        XCTAssertNil(m.download)
        try await Task.sleep(for: .milliseconds(50))
        XCTAssertEqual(received, 0)
        XCTAssertNil(m.error, "a cancel isn't an error")
    }

    func testEachFailureHasItsOwnMessage() async throws {
        let failures: [PDFDownloadError] = [.notPDF, .tooBig(maxMB: 150), .site(status: 403), .unreachable]
        var messages: Set<String> = []
        for failure in failures {
            let m = LinkImportModel(downloader: ScriptedDownloader(failure: failure))
            m.add(link: "https://example.com/rules", gameID: nil)
            try await until({ m.error != nil })
            XCTAssertNil(m.download)
            messages.insert(try XCTUnwrap(m.error))
        }
        XCTAssertEqual(messages.count, failures.count)
        XCTAssertTrue(LinkImportModel.message(for: PDFDownloadError.tooBig(maxMB: 150)).contains("150"))
        XCTAssertTrue(LinkImportModel.message(for: PDFDownloadError.site(status: 403)).contains("403"))
    }

    // MARK: Into the review (S14)

    func testADownloadedPDFOpensTheReviewForItsGame() async throws {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "link-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders(), downloads: ScriptedDownloader()))
        library.addSample()
        let gameID = try XCTUnwrap(library.games.first?.id)
        library.links.add(link: "https://example.com/Root%20Riverfolk.pdf", gameID: gameID)
        try await until({ library.review != nil })
        let review = try XCTUnwrap(library.review)
        XCTAssertEqual(review.preferredGameID, gameID, "suggested for the game page it came from")
        XCTAssertEqual(review.fileNames.count, 1)
        XCTAssertFalse(library.reviewIsShared)
    }

    // MARK: The live downloader's checks

    func testOnlyAPDFsBytesCountAsAPDF() throws {
        let dir = FileManager.default.temporaryDirectory.appending(path: "pdf-check-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let pdf = dir.appending(path: "a"), html = dir.appending(path: "b")
        try Data("\u{FEFF}%PDF-1.7\n…".utf8).write(to: pdf)
        try Data("<!doctype html><title>Root</title>".utf8).write(to: html)
        XCTAssertTrue(URLSessionPDFDownloader.startsAsPDF(pdf))
        XCTAssertFalse(URLSessionPDFDownloader.startsAsPDF(html))
        let kept = try URLSessionPDFDownloader.keep(pdf, named: "download")
        XCTAssertEqual(kept.lastPathComponent, "download.pdf", "named as the site names it, as a PDF")
    }
}
