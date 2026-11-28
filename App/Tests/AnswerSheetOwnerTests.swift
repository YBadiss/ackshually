import XCTest
@testable import Ackshually

/// #69: a viewer that is no longer on top of the stack (Back, the edge swipe, End Session) hides its answer sheet at
/// once (the system only dismisses the sheet after the pop); Continue shows it again.
@MainActor
final class AnswerSheetOwnerTests: XCTestCase {
    func testAPoppedViewerHidesItsSheet() throws {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "sheet-owner-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        library.seedSample()
        let id = Library.sampleFileName
        library.navigationPath = [.game(id: id)]
        library.startSession(id)
        let v = try XCTUnwrap(library.current)
        XCTAssertFalse(v.presentation.sheetLeaving)

        library.navigationPath = [.game(id: id)]
        XCTAssertTrue(v.presentation.sheetLeaving, "Back: the sheet shows nothing while the system dismisses it")
        let session = try XCTUnwrap(library.sessions.ongoing(id))
        library.open(id, session.id)
        XCTAssertTrue(library.current === v)
        XCTAssertFalse(v.presentation.sheetLeaving, "Continue: the answer shows again")
        library.endSession(id, session.id)
        XCTAssertTrue(v.presentation.sheetLeaving, "End Session pops the viewer")
    }
}
