import XCTest
@testable import Ackshually

/// #69: a viewer that is no longer on top of the stack (Back, the edge swipe) hides its answer sheet at once
/// (the system only dismisses the sheet after the pop); See the Rule shows it again.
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

        library.openRulebook(.game(id: id))
        XCTAssertFalse(v.presentation.sheetLeaving)
        library.navigationPath = [.game(id)]
        XCTAssertTrue(v.presentation.sheetLeaving, "Back: the sheet shows nothing while the system dismisses it")
        library.openRulebook(.game(id: id))
        XCTAssertFalse(v.presentation.sheetLeaving, "the answer shows again")
        library.navigationPath = []
        XCTAssertTrue(v.presentation.sheetLeaving)
    }
}
