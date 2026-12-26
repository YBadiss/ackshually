import XCTest
import UIKit
import AckshuallyCore
@testable import Ackshually

/// OCR starts at import, not at the first session (#56): picked PDFs go to the server as soon as the review opens,
/// a scan waits under Sorting… for the words the server reads on its first pages and is sorted on them, Cancel and
/// Skip forget the files again, and after Add the server's OCR'd copy replaces the library file with no viewer open.
/// Scripted server, no network.
@MainActor
final class ImportOCRTests: XCTestCase {
    private var storage: InMemoryLibraryStorage!

    private func library(_ server: ScriptedPreparation, _ suggestions: ScriptedSuggestions = ScriptedSuggestions(reply: nil)) -> LibraryModel {
        storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "import-ocr-\(UUID().uuidString)", directoryHint: .isDirectory))
        return LibraryModel(dependencies: .inMemory(library: storage, suggestions: suggestions, preparation: server))
    }

    private func picked(_ names: String...) throws -> [URL] {
        let dir = FileManager.default.temporaryDirectory.appending(path: "picked-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        // Different pages per file: books are known by their bytes on the server.
        return try names.enumerated().map { i, name in
            try FixtureRulebook.write(to: dir.appending(path: name), pages: Array(FixtureRulebook.expansionPages.prefix(i % 2 + 1)))
        }
    }

    /// A scanned rulebook: pages that are pictures, no text layer.
    private func scanned(_ name: String) throws -> URL {
        let url = FileManager.default.temporaryDirectory.appending(path: "scanned-\(UUID().uuidString)", directoryHint: .isDirectory)
            .appending(path: name)
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        let picture = UIGraphicsImageRenderer(size: CGSize(width: 200, height: 260)).image { ctx in
            UIColor.darkGray.setFill()
            ctx.fill(CGRect(x: 20, y: 40, width: 160, height: 30))
        }
        let data = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 612, height: 792)).pdfData { ctx in
            for _ in 0..<3 {
                ctx.beginPage()
                picture.draw(in: ctx.pdfContextBounds)
            }
        }
        try data.write(to: url)
        return url
    }

    private func eventually(_ what: String, file: StaticString = #filePath, line: UInt = #line, _ condition: () -> Bool) async {
        let clock = ContinuousClock(), end = clock.now + .seconds(5)
        while clock.now < end {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(10))
        }
        XCTFail("timed out waiting for \(what)", file: file, line: line)
    }

    func testPickedFilesGoToTheServerWhenTheReviewOpens() async throws {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .reading, pages: 3, done: 1)])
        let l = library(server)
        l.addRulebooks(try picked("power-grid.pdf", "azul.pdf"))
        XCTAssertNotNil(l.review)
        await eventually("both uploaded") { server.uploads == 2 }
        XCTAssertTrue(server.forgotten.isEmpty)
    }

    func testCancelForgetsTheUploads() async throws {
        let server = ScriptedPreparation(available: true)
        let l = library(server)
        l.addRulebooks(try picked("power-grid.pdf", "azul.pdf"))
        await eventually("both uploaded") { server.uploads == 2 }
        l.cancelReview()
        await eventually("both forgotten") { server.forgotten.count == 2 }
    }

    /// Add: the books are followed until read, and the OCR'd copy (with its text layer) replaces the file before any
    /// session opens; a skipped book is forgotten.
    func testAddKeepsTheOCRdCopyWithoutASession() async throws {
        // The copy: another real PDF (a library file is only replaced by one PDFKit opens).
        let copyURL = try FixtureRulebook.write(to: FileManager.default.temporaryDirectory.appending(path: "ocr-copy-\(UUID().uuidString).pdf"))
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .done, pages: 3, done: 3)],
                                         copy: try Data(contentsOf: copyURL))
        let l = library(server, ScriptedSuggestions(reply: .success([
            .init(fileName: "power-grid.pdf", target: .new(name: "Power Grid"), role: .core, title: "Rulebook",
                  reason: "cover", notARulebook: false),
            .init(fileName: "score-pad.pdf", target: .new(name: "Power Grid"), role: .core, title: "Score pad",
                  reason: "score sheet", notARulebook: true),
        ])))
        l.addRulebooks(try picked("power-grid.pdf", "score-pad.pdf"))
        await eventually("sorted and uploaded") { l.review?.isSorting == false && server.uploads == 2 }
        XCTAssertEqual(l.review?.skipped.map(\.fileName), ["score-pad.pdf"])
        l.confirmReview()
        XCTAssertTrue(l.viewers.isEmpty, "no session opened")
        await eventually("the OCR'd copy kept") {
            l.games.first?.books.first.flatMap { try? Data(contentsOf: storage.url(for: $0.fileName)) } == server.copyData
        }
        await eventually("the skipped one forgotten") { server.forgotten.count == 1 }
    }

    /// The screenshot's bug: a scan landed under Skipped ("No text layer, cannot identify game"). It now waits,
    /// marked as being read, until the server has its first pages, and the sorter gets their words.
    func testAScanIsSortedOnTheWordsOfItsFirstPages() async throws {
        let server = ScriptedPreparation(available: true, statuses: [
            ServerOCRStatus(state: .reading, pages: 12, done: 1),
            ServerOCRStatus(state: .reading, pages: 12, done: 2, firstPages: "POWER GRID\nRULEBOOK"),
        ])
        let suggestions = ScriptedSuggestions(reply: .success([
            .init(fileName: "power-grid.pdf", target: .new(name: "Power Grid"), role: .core, title: "Rulebook",
                  reason: "cover", notARulebook: false),
        ]))
        let l = library(server, suggestions)
        l.addRulebooks([try scanned("power-grid.pdf")])
        await eventually("marked as being read") { l.review?.reading == ["power-grid.pdf"] }
        XCTAssertTrue(l.review?.isSorting == true, "under Sorting… while the server reads")
        await eventually("sorted") { l.review?.isSorting == false }
        XCTAssertEqual(l.review?.reading, [])
        XCTAssertEqual(suggestions.asked.files.first?.map(\.text), ["POWER GRID RULEBOOK"])
        XCTAssertEqual(l.review?.groups.map(\.name), ["Power Grid"])
        XCTAssertEqual(l.review?.skipped, [])
    }

    /// The review's rows get each book's language from the upload's reply (#102), without asking for its status (which
    /// would take the scan's "being read" step above).
    func testTheReviewGetsTheLanguageFromTheUpload() async throws {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .done, pages: 3, done: 3)],
                                         uploadLanguage: "fr")
        let l = library(server, ScriptedSuggestions(reply: .success([
            .init(fileName: "power-grid.pdf", target: .new(name: "Power Grid"), role: .core, title: "Rulebook",
                  reason: "cover", notARulebook: false),
        ])))
        l.addRulebooks(try picked("power-grid.pdf"))
        await eventually("the language from the upload") {
            l.review?.groups.flatMap(\.books).first?.language == "fr"
        }
    }

    /// A scan the server can't read (failed, or OCR off) is sorted at once, on its name.
    func testAScanTheServerCantReadIsSortedAtOnce() async throws {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .failed, pages: 3, done: 0)])
        let suggestions = ScriptedSuggestions(reply: .success([]))
        let l = library(server, suggestions)
        l.addRulebooks([try scanned("power-grid.pdf")])
        await eventually("sorted") { l.review?.isSorting == false }
        XCTAssertEqual(suggestions.asked.files.first?.map(\.text), [""])
    }

    /// A PDF with a text layer doesn't wait for the server.
    func testATextPDFIsSortedWithoutWaiting() async throws {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .checking)])
        let l = library(server, ScriptedSuggestions(reply: .success([])))
        l.addRulebooks(try picked("azul.pdf"))
        await eventually("sorted") { l.review?.isSorting == false }
        XCTAssertEqual(l.review?.reading, [])
    }

    func testWithoutAServerNothingIsUploaded() async throws {
        let server = ScriptedPreparation(available: false)
        let l = library(server)
        l.addRulebooks(try picked("power-grid.pdf"))
        await eventually("unsorted") { l.review?.isSorting == false }
        l.confirmReview()
        try await Task.sleep(for: .milliseconds(50))
        XCTAssertEqual(server.uploads, 0)
    }
}
