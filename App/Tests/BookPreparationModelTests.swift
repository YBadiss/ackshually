import XCTest
import AckshuallyCore
@testable import Ackshually

/// A game's books go to the server when it opens, and can't be asked about until the server has read them; each OCR'd copy
/// is handed back to replace the library file (#56). Scripted server, no network.
@MainActor
final class BookPreparationModelTests: XCTestCase {
    private let pdf = Data("%PDF-scan".utf8)

    private func status(_ state: ServerOCRStatus.Reading.State, seconds: Int = 0, ocr: ServerOCRStatus.State = .none, scans: Int = 0, done: Int = 0) -> ServerOCRStatus {
        ServerOCRStatus(state: ocr, pages: scans, done: done, reading: .init(state: state, pages: 283, seconds: seconds))
    }

    /// Runs until every book is read (or can't be); everything `reading` was on the way.
    private func follow(_ server: ScriptedPreparation, onCopy: @escaping @MainActor (String, Data) -> Void = { _, _ in }) async -> (BookPreparationModel, [BookReading?]) {
        let model = BookPreparationModel(preparation: server, interval: .milliseconds(10))
        var done = false
        model.start([.init(fileName: "scan.pdf", title: "Scan", pages: 8, pdf: pdf)], onCopy: onCopy) { done = true }
        var seen: [BookReading?] = []
        for _ in 0..<500 where !done {
            if seen.last != model.reading { seen.append(model.reading) }
            try? await Task.sleep(for: .milliseconds(1))
        }
        XCTAssertTrue(done)
        return (model, seen)
    }

    func testANewBookIsSentThenReadThenItsCopyIsKept() async {
        let server = ScriptedPreparation(available: true, statuses: [
            nil,
            status(.reading, seconds: 110, ocr: .reading, scans: 8, done: 3),
            status(.reading, seconds: 20, ocr: .done, scans: 8, done: 8),
            status(.ready, ocr: .done, scans: 8, done: 8),
        ])
        var copies: [(String, Data)] = []
        let (model, seen) = await follow(server) { copies.append(($0, $1)) }
        XCTAssertEqual(server.uploads, 1)
        XCTAssertTrue(seen.contains(.underway(pages: 283, seconds: 110, scans: .init(done: 3, total: 8))), "\(seen)")
        XCTAssertNil(model.reading, "it can be asked about")
        XCTAssertEqual(copies.map(\.0), ["scan.pdf"], "once")
        XCTAssertEqual(copies.first?.1, server.copyData)
    }

    func testABookAlreadyReadIsNeitherSentNorWaitedFor() async {
        let server = ScriptedPreparation(available: true, statuses: [status(.ready)])
        let (model, seen) = await follow(server)
        XCTAssertEqual(server.uploads, 0)
        XCTAssertEqual(seen.compactMap { $0 }, [])
        XCTAssertNil(model.reading)
    }

    /// An older server answers at any time: its scanned pages are still followed, for the copy.
    func testAnOlderServerDoesNotHoldQuestions() async {
        let server = ScriptedPreparation(available: true, statuses: [ServerOCRStatus(state: .reading, pages: 8, done: 3), ServerOCRStatus(state: .done, pages: 8, done: 8)])
        var copies = 0
        let (_, seen) = await follow(server) { _, _ in copies += 1 }
        XCTAssertEqual(seen.compactMap { $0 }, [])
        XCTAssertEqual(copies, 1)
    }

    func testABookThatCouldNotBeReadCanBeTriedAgain() async {
        let server = ScriptedPreparation(available: true, statuses: [status(.failed), status(.reading, seconds: 9), status(.ready)])
        let (model, _) = await follow(server)
        XCTAssertEqual(model.reading, .failed(title: "Scan"))
        model.again()
        XCTAssertNotEqual(model.reading, .failed(title: "Scan"))
        for _ in 0..<500 where model.reading != nil { try? await Task.sleep(for: .milliseconds(2)) }
        XCTAssertNil(model.reading)
        XCTAssertEqual(server.readsAgain, 1)
    }

    func testNoServerNoUpload() async {
        let server = ScriptedPreparation(available: false)
        let (model, _) = await follow(server)
        XCTAssertEqual(server.uploads, 0)
        XCTAssertNil(model.reading)
    }

    func testWhatTheMeepleSaysMeanwhile() {
        let long = BookReading.underway(pages: 283, seconds: 110, scans: .init(done: 3, total: 8))
        XCTAssertEqual(long.words(line: 0), "283 pages! Let me read it first.")
        XCTAssertEqual(long.words(line: 1), "So far, so good.")
        XCTAssertEqual(long.hint, "Scanned pages: 3 of 8. About 2 minutes left. Only this once.")
        XCTAssertEqual(BookReading.underway(pages: 12, seconds: 15).words(line: 0), "Let me read the rules first.")
        XCTAssertEqual(BookReading.underway(pages: 12, seconds: 15).hint, "A few seconds left. Only this once.")
        XCTAssertEqual(BookReading.underway(pages: 12, seconds: nil).hint, "Only this once.")
    }

    /// Removing a book the server is reading stops it there (it is forgotten).
    func testRemovingABookForgetsItOnTheServer() async throws {
        let server = ScriptedPreparation(available: true, statuses: [nil, status(.reading, seconds: 60), nil, status(.reading, seconds: 60)])
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "prep-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders(), preparation: server))
        library.seedSampleSet()
        let id = Library.sampleFileName
        let solar = Library.sampleExpansionFileName
        XCTAssertEqual(library.game(id)?.booksInPlay.count, 2, "the sample with its add-on ticked")
        library.navigationPath = [.game(id)]
        for _ in 0..<500 where library.current?.preparation.reading == nil { try await Task.sleep(for: .milliseconds(10)) }
        XCTAssertNotNil(library.current?.preparation.reading, "both books in play are read before the first question")
        library.removeBook(solar, from: id)
        for _ in 0..<100 where server.forgotten.isEmpty { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertEqual(server.forgotten.count, 1)
    }
}
