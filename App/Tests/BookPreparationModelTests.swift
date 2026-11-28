import XCTest
import AckshuallyCore
@testable import Ackshually

/// #56: a viewer's books go to the server when it opens; while the server reads scanned pages the progress line
/// counts them, and each OCR'd copy is handed back to replace the library file. Scripted server, no network.
@MainActor
final class BookPreparationModelTests: XCTestCase {
    private let pdf = Data("%PDF-scan".utf8)

    func testCountsScannedPagesThenHandsBackTheCopy() async {
        let server = ScriptedPreparation(available: true, statuses: [
            ServerOCRStatus(state: .checking),
            ServerOCRStatus(state: .reading, pages: 8, done: 3),
            ServerOCRStatus(state: .reading, pages: 8, done: 7),
            ServerOCRStatus(state: .done, pages: 8, done: 8),
        ])
        let model = BookPreparationModel(preparation: server, interval: .milliseconds(10))
        var done = false
        var copies: [(String, Data)] = []
        model.start([.init(fileName: "scan.pdf", pdf: pdf)]) { copies.append(($0, $1)); done = true }
        var seen: [BookPreparationModel.Progress?] = []
        for _ in 0..<300 where !(done && model.progress == nil) {
            if seen.last != model.progress { seen.append(model.progress) }
            try? await Task.sleep(for: .milliseconds(2))
        }
        XCTAssertEqual(server.uploads, 1, "uploaded when the viewer opens")
        XCTAssertTrue(seen.contains(.init(done: 3, total: 8, waiting: false)), "\(seen)")
        XCTAssertEqual(copies.map(\.0), ["scan.pdf"])
        XCTAssertEqual(copies.first?.1, server.copyData)
        XCTAssertNil(model.progress, "the line goes once every page is read")
    }

    func testTextBookShowsNothingAndNoCopy() async {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .checking), ServerOCRStatus(state: .none)])
        let model = BookPreparationModel(preparation: server, interval: .milliseconds(5))
        var copies = 0
        model.start([.init(fileName: "rules.pdf", pdf: pdf)]) { _, _ in copies += 1 }
        try? await Task.sleep(for: .milliseconds(100))
        XCTAssertNil(model.progress)
        XCTAssertEqual(copies, 0)
    }

    func testWaitingWhileAnotherBookIsRead() async {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .queued, pages: 5, done: 0)])
        let model = BookPreparationModel(preparation: server, interval: .milliseconds(5))
        model.start([.init(fileName: "scan.pdf", pdf: pdf)]) { _, _ in }
        for _ in 0..<100 where model.progress == nil { try? await Task.sleep(for: .milliseconds(2)) }
        XCTAssertEqual(model.progress, .init(done: 0, total: 5, waiting: true))
        model.stop()
        XCTAssertNil(model.progress)
    }

    func testNoServerNoUpload() async {
        let server = ScriptedPreparation(available: false)
        let model = BookPreparationModel(preparation: server, interval: .milliseconds(5))
        model.start([.init(fileName: "scan.pdf", pdf: pdf)]) { _, _ in }
        try? await Task.sleep(for: .milliseconds(30))
        XCTAssertEqual(server.uploads, 0)
        XCTAssertNil(model.progress)
    }

    /// Asked before the pages are read: the whole page, with a note that says why.
    func testWholePageNoteWhileReading() {
        let model = Fixtures.model(.idle)
        model.preparation.show(.init(done: 2, total: 6, waiting: false))
        XCTAssertEqual(ViewerModel.readingNote, "Still reading scanned pages: the whole page for now.")
        model.preparation.show(nil)
        XCTAssertNil(model.preparation.progress)
    }

    /// Removing a book the server is reading stops it there (it is forgotten).
    func testRemovingABookForgetsItOnTheServer() async throws {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .reading, pages: 4, done: 1)])
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "prep-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders(), preparation: server))
        library.seedSampleSet()
        let id = Library.sampleFileName
        let solar = Library.sampleExpansionFileName
        XCTAssertEqual(library.game(id)?.booksInPlay.count, 2, "the sample with its add-on ticked")
        library.navigationPath = [.game(id: id)]
        library.startSession(id)
        for _ in 0..<500 where server.uploads < 2 { try await Task.sleep(for: .milliseconds(10)) }
        XCTAssertEqual(server.uploads, 2, "both books in play go to the server when the viewer opens")
        library.removeBook(solar, from: id)
        for _ in 0..<100 where server.forgotten.isEmpty { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertEqual(server.forgotten.count, 1)
    }
}
