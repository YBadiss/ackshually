import XCTest
import AckshuallyCore
@testable import Ackshually

/// The one-time change of names (#141): every game, session, answer and PDF is still there afterwards, also when it's
/// interrupted anywhere, and a library that can't be converted is left as it was.
final class LibraryConverterTests: XCTestCase {
    private var folder: URL!
    private let t0 = Date(timeIntervalSince1970: 1_800_000_000)

    override func setUpWithError() throws {
        folder = FileManager.default.temporaryDirectory.appending(path: "convert-\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    override func tearDown() { try? FileManager.default.removeItem(at: folder) }

    private func url(_ name: String) -> URL { folder.appending(path: name) }
    private func file(_ name: String, _ text: String) throws { try Data(text.utf8).write(to: url(name)) }
    private func bytes(_ name: String) -> String? { (try? Data(contentsOf: url(name))).map { String(decoding: $0, as: UTF8.self) } }
    private func named(_ text: String) -> String { BookFile.name(fingerprint: RulebookServer.id(of: Data(text.utf8))) }
    private var files: Set<String> { Set((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []) }
    private var logFiles: Set<String> { Set((try? FileManager.default.contentsOfDirectory(atPath: Library.sessionsFolder(in: folder).path)) ?? []) }

    private func turn(_ question: String, _ books: [String], rating: Bool? = nil) throws -> SessionTurn {
        let answer = try JSONDecoder().decode(Answer.self, from: Data("""
        {"restated_question":"\(question)","verdict":"Yes.","confidence":"stated","steps":[],"branches":[],"assumptions":[],"needs_web":false}
        """.utf8))
        return SessionTurn(asked: t0, question: question, answer: answer, rawAssistantText: "{}", books: books, rating: rating, model: "m")
    }

    /// Root (three books, one of them removed since), Azul (with the same PDF as one of Root's), and the sample.
    private func library() throws -> LibraryIndex {
        try file("root.pdf", "root law")
        try file("Riverfolk 2.PDF", "riverfolk")
        try file("azul.pdf", "azul")
        try file("river copy.pdf", "riverfolk")
        try file(Library.sampleFileName, "sample")
        let river = LibraryBook(fileName: "Riverfolk 2.PDF", title: "Riverfolk", role: .addOn, ticked: false, language: "en")
        let root = LibraryEntry(id: "root.pdf", title: "Root", added: t0, lastOpened: t0 + 60,
                                books: [LibraryBook(fileName: "root.pdf", title: "Law of Root"), river], playLanguage: "en")
        let azul = LibraryEntry(id: "azul.pdf", title: "Azul", added: t0, lastOpened: t0 + 30,
                                books: [LibraryBook(fileName: "azul.pdf", title: "Azul"), LibraryBook(fileName: "river copy.pdf", title: "R", role: .addOn)])
        let index = LibraryIndex(entries: [root, azul, LibraryEntry(fileName: Library.sampleFileName, title: "Sample", added: t0, lastOpened: t0)])
        try index.save(to: url("library.json"))

        var log = SessionLog(gameID: "root.pdf")
        let s = log.start(books: root.books, language: "en", at: t0)
        // `azul.pdf` was a book of Root's then, before Azul's took the name.
        log.record(try turn("one", ["root.pdf", "azul.pdf"], rating: true), in: s.id)
        log.record(try turn("two", ["root.pdf", "Riverfolk 2.PDF"]), in: s.id)
        log.end(s.id, at: t0 + 100)
        log.start(books: [root.books[0]], at: t0 + 200)
        Library.save(log, in: folder)
        var sample = SessionLog(gameID: Library.sampleFileName)
        sample.start(books: [LibraryBook(fileName: Library.sampleFileName, title: "Sample")], at: t0)
        Library.save(sample, in: folder)
        return index
    }

    private func logs() -> [String: SessionLog] { Dictionary(uniqueKeysWithValues: Library.loadSessions(in: folder).map { ($0.gameID, $0) }) }

    private func checkConverted(_ index: LibraryIndex, line: UInt = #line) throws {
        XCTAssertEqual(try LibraryIndex.load(from: url("library.json")), index, "saved", line: line)
        XCTAssertEqual(index.entries.map(\.title), ["Root", "Azul", "Sample"], line: line)
        let (root, azul, sample) = (index.entries[0], index.entries[1], index.entries[2])
        XCTAssertNotNil(UUID(uuidString: root.id), line: line)
        XCTAssertNotNil(UUID(uuidString: azul.id), line: line)
        XCTAssertEqual(root.books, [LibraryBook(fileName: named("root law"), title: "Law of Root"),
                                    LibraryBook(fileName: named("riverfolk"), title: "Riverfolk", role: .addOn, ticked: false, language: "en")], line: line)
        XCTAssertEqual([root.playLanguage, azul.playLanguage], ["en", nil], line: line)
        XCTAssertEqual([root.added, root.lastOpened], [t0, t0 + 60], line: line)
        XCTAssertEqual(azul.books.map(\.fileName), [named("azul"), named("riverfolk")], "the same PDF in two games is one file", line: line)
        XCTAssertEqual(sample.id, Library.sampleFileName, line: line)

        XCTAssertEqual(files, [named("root law"), named("riverfolk"), named("azul"), Library.sampleFileName, "library.json", "Sessions",
                               LibraryConverter.backupFolderName], "nothing left over", line: line)
        for text in ["root law", "riverfolk", "azul"] { XCTAssertEqual(bytes(named(text)), text, line: line) }

        let logs = logs()
        XCTAssertEqual(Set(logs.keys), [root.id, sample.id], line: line)
        XCTAssertEqual(logFiles.count, 2, line: line)
        let log = try XCTUnwrap(logs[root.id], line: line)
        XCTAssertEqual(log.sessions.map(\.ended), [t0 + 100, nil], line: line)
        XCTAssertEqual(log.sessions[0].books.map(\.fileName), [named("root law"), named("riverfolk")], line: line)
        let turns = log.sessions[0].turns
        XCTAssertEqual(turns.map(\.question), ["one", "two"], line: line)
        XCTAssertEqual(turns.map(\.rating), [true, nil], line: line)
        XCTAssertEqual(turns[1].books, [named("root law"), named("riverfolk")], line: line)
        XCTAssertEqual(turns[0].books[0], named("root law"), line: line)
        XCTAssertNotEqual(turns[0].books[1], named("azul"), "Root's old book isn't Azul's", line: line)
        XCTAssertNotNil(BookFile.fingerprint(of: turns[0].books[1]), line: line)
    }

    func testEverythingIsStillThereUnderItsNewName() throws {
        let before = try library()
        let oldLogs = logs()
        let converted = LibraryConverter(folder: folder).run(before)
        try checkConverted(converted)
        // As it was, to go back to.
        let backup = url(LibraryConverter.backupFolderName)
        XCTAssertEqual(try LibraryIndex.load(from: backup.appending(path: "library.json")), before)
        XCTAssertEqual(Set(Library.loadSessions(in: backup).map(\.gameID)), Set(oldLogs.keys))

        XCTAssertEqual(LibraryConverter(folder: folder).run(converted), converted, "once")
        try checkConverted(converted)
    }

    func testKilledAfterAnyStepTheNextLaunchFinishes() throws {
        for step in LibraryConverter.Step.allCases {
            try? FileManager.default.removeItem(at: folder)
            try setUpWithError()
            let before = try library()
            let oldLogs = logs()
            XCTAssertEqual(LibraryConverter(folder: folder, stopAfter: step).run(before), before)
            let onDisk = try XCTUnwrap(LibraryIndex.load(from: url("library.json")))
            if step != .indexWritten {
                XCTAssertEqual(onDisk, before, "\(step)")
                XCTAssertTrue(before.fileNames.allSatisfy { files.contains($0) }, "\(step): the old library still works")
                for (id, log) in oldLogs { XCTAssertEqual(logs()[id], log, "\(step)") }
            }
            try checkConverted(LibraryConverter(folder: folder).run(onDisk))
        }
    }

    /// Put off, then used for a while: what changed meanwhile isn't lost.
    func testWhatChangedBetweenTwoTriesIsKept() throws {
        var index = LibraryConverter(folder: folder, stopAfter: .sessionsWritten).run(try library())
        var log = try XCTUnwrap(logs()["root.pdf"])
        log.record(try turn("three", ["root.pdf"]), in: log.sessions[1].id)
        Library.save(log, in: folder)
        try file("root.pdf", "root law, read by the server")
        index.renameGame("root.pdf", to: "Root!")
        try index.save(to: url("library.json"))

        let converted = LibraryConverter(folder: folder).run(index)
        let root = converted.entries[0]
        XCTAssertEqual(root.title, "Root!")
        XCTAssertEqual(bytes(root.books[0].fileName), "root law, read by the server")
        XCTAssertEqual(logs()[root.id]?.sessions[1].turns.map(\.question), ["three"])
    }

    func testALibraryThatCantBeConvertedIsLeftAlone() throws {
        let before = try library()
        // A folder where a PDF should be: it exists, and can't be read.
        try FileManager.default.removeItem(at: url("azul.pdf"))
        try FileManager.default.createDirectory(at: url("azul.pdf"), withIntermediateDirectories: true)
        XCTAssertEqual(LibraryConverter(folder: folder).run(before), before)
        XCTAssertEqual(try LibraryIndex.load(from: url("library.json")), before)
        XCTAssertEqual(Set(logs().keys), ["root.pdf", Library.sampleFileName])
        XCTAssertEqual(bytes("root.pdf"), "root law")
    }

    func testTheSamePDFTwiceInAGameIsOneBook() throws {
        try file("a.pdf", "same")
        try file("a 2.pdf", "same")
        let g = LibraryEntry(id: "a.pdf", title: "A", added: t0, lastOpened: t0,
                             books: [LibraryBook(fileName: "a.pdf", title: "A", role: .addOn, ticked: false), LibraryBook(fileName: "a 2.pdf", title: "A again")])
        let out = LibraryConverter(folder: folder).run(LibraryIndex(entries: [g]))
        XCTAssertEqual(out.entries[0].books.map(\.fileName), [named("same")])
        XCTAssertEqual(out.entries[0].books[0].role, .core)
        XCTAssertEqual(bytes(named("same")), "same")
        XCTAssertFalse(files.contains("a.pdf") || files.contains("a 2.pdf"))
    }

    func testAFingerprintIsNeverATitle() {
        XCTAssertEqual(LoadedRulebook.prettyTitle(from: url(named("x")), pdfTitle: nil), "Rulebook")
    }

    func testAnEmptyOrNewLibraryIsntTouched() throws {
        XCTAssertEqual(LibraryConverter(folder: folder).run(LibraryIndex()), LibraryIndex())
        XCTAssertEqual(files, [])
    }
}
