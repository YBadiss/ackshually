import XCTest
import AckshuallyCore
@testable import Ackshually

/// PDFs shared to the app (#55: Files, Safari, Mail, Messages, AirDrop → `onOpenURL`): they take the ＋ path into
/// the review (S14), wait for the index on a cold launch, make one batch when several arrive together, join a
/// review that's already open, leave nothing in `Documents/Inbox`, and a file that isn't a PDF is refused.
@MainActor
final class SharedFilesTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!

    private func library(loaded: Bool = true, _ suggestions: ScriptedSuggestions = ScriptedSuggestions(reply: nil)) -> LibraryModel {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "shared-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        return LibraryModel(dependencies: .inMemory(library: storage, suggestions: suggestions), loadIndex: loaded)
    }

    /// A file iOS copied into the inbox (Mail, Safari, AirDrop), or one opened in place (`inbox: false`, Files).
    private func shared(_ name: String, inbox: Bool = true) throws -> URL {
        let dir = inbox ? storage.inbox : FileManager.default.temporaryDirectory.appending(path: "files-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appending(path: name)
        if url.pathExtension == "pdf" {
            try FixtureRulebook.write(to: url, pages: FixtureRulebook.expansionPages)
        } else {
            try Data("notes".utf8).write(to: url)
        }
        return url
    }

    private func exists(_ url: URL) -> Bool { FileManager.default.fileExists(atPath: url.path) }

    private func eventually(_ what: String, file: StaticString = #filePath, line: UInt = #line, _ condition: () -> Bool) async {
        let clock = ContinuousClock(), end = clock.now + .seconds(5)
        while clock.now < end {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(10))
        }
        XCTFail("timed out waiting for \(what)", file: file, line: line)
    }

    func testOnAColdLaunchTheFilesWaitForTheIndex() async throws {
        let l = library(loaded: false)
        let url = try shared("tile-garden.pdf")
        l.receiveShared([url])
        await l.sharedFilesHandled()
        XCTAssertNil(l.review, "not before the index has loaded")
        XCTAssertTrue(exists(url))
        await l.load()
        XCTAssertEqual(l.review?.fileNames, ["tile-garden.pdf"])
        XCTAssertTrue(l.reviewIsShared, "shown over whatever is on screen")
        XCTAssertFalse(exists(url), "the inbox copy is deleted")
        XCTAssertFalse(exists(storage.inbox), "and the empty inbox with it")
        XCTAssertTrue(exists(storage.url(for: "tile-garden.pdf")), "the library has its own copy")
    }

    func testSeveralFilesMakeOneBatch() async throws {
        let l = library()
        // onOpenURL is called once per file.
        l.receiveShared([try shared("garden-rules.pdf")])
        l.receiveShared([try shared("garden-faq.pdf")])
        await l.sharedFilesHandled()
        XCTAssertEqual(l.review?.fileNames, ["garden-rules.pdf", "garden-faq.pdf"])
        await eventually("unsorted") { l.review?.isSorting == false }
        XCTAssertEqual(l.review?.groups.count, 2, "no suggestion: each its own game, as after ＋")
        XCTAssertTrue(l.games.isEmpty, "nothing is saved before Add")
    }

    func testAFileOpenedInPlaceIsCopiedAndLeftWhereItIs() async throws {
        let l = library()
        let url = try shared("tile-garden.pdf", inbox: false)
        l.receiveShared([url])
        await l.sharedFilesHandled()
        XCTAssertEqual(l.review?.fileNames, ["tile-garden.pdf"])
        XCTAssertTrue(exists(url), "Files' original is not ours to delete")
    }

    func testFilesSharedWhileTheSheetIsOpenJoinIt() async throws {
        let l = library(ScriptedSuggestions(reply: .success([
            .init(fileName: "garden-rules.pdf", target: .new(name: "Tile Garden"), role: .core, title: "Rulebook",
                  reason: "", notARulebook: false),
            .init(fileName: "garden-faq.pdf", target: .new(name: "Tile Garden"), role: .addOn, title: "FAQ",
                  reason: "", notARulebook: false),
        ]), delay: .milliseconds(50)))
        l.addRulebooks([try shared("garden-rules.pdf", inbox: false)])
        XCTAssertFalse(l.reviewIsShared, "＋ shows the sheet from My Games")
        l.receiveShared([try shared("garden-faq.pdf")])
        await l.sharedFilesHandled()
        XCTAssertEqual(l.review?.fileNames, ["garden-rules.pdf", "garden-faq.pdf"], "the same batch")
        XCTAssertFalse(l.reviewIsShared, "still shown from where it was opened")
        await eventually("sorted") { l.review?.isSorting == false }
        XCTAssertEqual(l.review?.groups.map(\.name), ["Tile Garden"])
        XCTAssertEqual(l.review?.groups.first?.books.map(\.title), ["Rulebook", "FAQ"])
        XCTAssertFalse(exists(storage.inbox))
    }

    func testANonPDFIsRefused() async throws {
        let l = library()
        let notes = try shared("notes.txt")
        l.receiveShared([notes])
        await l.sharedFilesHandled()
        XCTAssertNil(l.review)
        XCTAssertEqual(l.error, "Couldn't open notes.txt as a PDF.")
        XCTAssertFalse(exists(notes), "the inbox copy is deleted too")

        l.receiveShared([try shared("a.txt"), try shared("tile-garden.pdf"), try shared("b.doc")])
        await l.sharedFilesHandled()
        XCTAssertEqual(l.review?.fileNames, ["tile-garden.pdf"], "the PDFs still go to the review")
        XCTAssertEqual(l.error, "Couldn't open 2 of the shared files as PDFs.")
    }

    func testAfterAddOneNewGameOpensUnlessTheAppHasASheetUp() async throws {
        let l = library()
        l.receiveShared([try shared("tile-garden.pdf")])
        await l.sharedFilesHandled()
        await eventually("unsorted") { l.review?.isSorting == false }
        l.confirmReview()
        l.reviewDismissed(open: false)
        XCTAssertTrue(l.path.isEmpty, "the app's own sheet stays; nothing opens under it")
        XCTAssertEqual(l.games.map(\.id), ["tile-garden.pdf"])
    }
}
