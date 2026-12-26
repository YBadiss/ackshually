import XCTest
import AckshuallyCore
@testable import Ackshually

/// The files of a synced library: its state, and one account's library put away for another's.
final class LibrarySyncFilesTests: XCTestCase {
    private var folder: URL!

    override func setUpWithError() throws {
        folder = FileManager.default.temporaryDirectory.appending(path: "files-\(UUID().uuidString)/Rulebooks", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    override func tearDown() { try? FileManager.default.removeItem(at: folder.deletingLastPathComponent()) }

    func testTheStateIsKeptAndADamagedOneIsIgnored() throws {
        XCTAssertNil(Library.loadSync(in: folder))
        var state = LibrarySync(account: "me")
        state.savedBooks = ["a"]
        Library.save(state, in: folder)
        XCTAssertEqual(Library.loadSync(in: folder), state)
        try Data("{".utf8).write(to: Library.syncURL(in: folder))
        XCTAssertNil(Library.loadSync(in: folder))
        Library.save(nil, in: folder)
        XCTAssertFalse(FileManager.default.fileExists(atPath: Library.syncURL(in: folder).path))
    }

    func testALibraryPutAwayComesBackWithItsFiles() throws {
        try Data("mine".utf8).write(to: folder.appending(path: "a.pdf"))
        Library.setAside(account: "me", in: folder)
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), [])
        XCTAssertFalse(Library.bringBack(account: "other", in: folder))
        try Data("theirs".utf8).write(to: folder.appending(path: "b.pdf"))
        XCTAssertTrue(Library.bringBack(account: "me", in: folder))
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), ["a.pdf"])
        XCTAssertFalse(Library.bringBack(account: "me", in: folder), "once")
    }

    func testOnlyAReadablePDFIsStored() throws {
        XCTAssertFalse(Library.store(Data("not a pdf".utf8), as: "a.pdf", in: folder))
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appending(path: "a.pdf").path))
    }
}
