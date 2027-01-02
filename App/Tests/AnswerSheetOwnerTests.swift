import XCTest
@testable import Ackshually

/// #69: a viewer that is no longer on top of the stack (Back, the edge swipe) hides its answer sheet at once
/// (the system only dismisses the sheet after the pop), and so does one in Talk.
@MainActor
final class AnswerSheetOwnerTests: XCTestCase {
    func testAPoppedViewerHidesItsSheet() throws {
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "sheet-owner-\(UUID().uuidString)", directoryHint: .isDirectory))
        let library = LibraryModel(dependencies: .inMemory(library: storage, providers: ScriptedProviders()))
        library.seedSample()
        let id = Library.sampleFileName
        library.navigationPath = [.game(id)]
        let v = try XCTUnwrap(library.current)
        v.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        XCTAssertTrue(v.presentation.sheetLeaving, "the sheet is the rulebook's")

        library.switchMode(v)
        XCTAssertFalse(v.presentation.sheetLeaving)
        library.switchMode(v)
        XCTAssertTrue(v.presentation.sheetLeaving, "Talk: nothing of it while the system dismisses it")
        library.switchMode(v)
        library.navigationPath = []
        XCTAssertTrue(v.presentation.sheetLeaving, "Back: the same")
        library.navigationPath = [.game(id)]
        XCTAssertFalse(v.presentation.sheetLeaving, "opened again in Rules")
    }
}
