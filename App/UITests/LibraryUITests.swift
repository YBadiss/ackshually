import XCTest

/// S1 · My Games → S13 · a game's page → S12 · a session in the viewer, and back, on the running app. Adding,
/// deleting, sessions and what a relaunch shows are unit-tested (`LibraryModelTests`, `SessionsModelTests`), the
/// screens' layout in-process (`GamePageLayoutTests`).
final class LibraryUITests: UITestCase {
    private static let sampleRow = "game-power-plant-rush.pdf"

    private func launch(_ args: [String]) {
        app.launchArguments = ["-demo", "YES", "-demoPace", "0"] + args
        app.launch()
    }

    private var listBar: XCUIElement { app.navigationBars["My Games"] }
    private var sampleRow: XCUIElement { app.buttons[Self.sampleRow] }
    private var gamePage: XCUIElement { any("gamePage") }
    private var start: XCUIElement { app.buttons["startSession"] }

    /// The navigation bar's Back button, whatever it is titled.
    private func back() {
        let bar = app.navigationBars.firstMatch
        let id = bar.buttons["BackButton"]
        (id.exists ? id : bar.buttons.element(boundBy: 0)).tap()
    }

    /// The system's interactive pop: a drag from the screen's leading edge.
    private func edgeSwipeBack() {
        let window = app.windows.firstMatch
        let from = window.coordinate(withNormalizedOffset: CGVector(dx: 0.005, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: window.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.5)))
    }

    private func onMyGames() -> Bool { app.buttons["addRulebook"].waitForExistence(timeout: 3) && !gamePage.exists }

    /// #47, the owner's priority: tapping a game pushes its full-screen page (no sheet), and both Back and the edge
    /// swipe return to My Games. The viewer is only ever pushed above the game page: Back from it lands there.
    func testGamePageBackByButtonAndEdgeSwipe() {
        launch(["-emptyLibrary", "YES", "-seedSample", "YES"])
        XCTAssertTrue(sampleRow.waitForExistence(timeout: 5))

        sampleRow.tap()
        XCTAssertTrue(gamePage.waitForExistence(timeout: 3), "a tap pushes the game page")
        XCTAssertFalse(app.sheets.firstMatch.exists)
        XCTAssertFalse(pdf.exists, "no viewer until a session starts")
        back()
        XCTAssertTrue(onMyGames(), "Back returns to My Games")

        sampleRow.tap()
        XCTAssertTrue(gamePage.waitForExistence(timeout: 3))
        edgeSwipeBack()
        XCTAssertTrue(onMyGames(), "the edge swipe returns to My Games")

        sampleRow.tap()
        XCTAssertTrue(start.waitForExistence(timeout: 3))
        start.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 5), "Start Session pushes the viewer")
        back()
        XCTAssertTrue(gamePage.waitForExistence(timeout: 3), "Back from the viewer lands on the game page")
        XCTAssertTrue(app.buttons["continueSession"].waitForExistence(timeout: 3), "with the session to continue")
        edgeSwipeBack()
        XCTAssertTrue(onMyGames())

        // The session is resumed from its game page (My Games has no Playing section, #70), above the page.
        sampleRow.tap()
        let resume = app.buttons["continueSession"]
        XCTAssertTrue(resume.waitForExistence(timeout: 3))
        resume.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 5))
        // The edge swipe from the viewer too (an interactive pop; SwiftUI's toolbar-glass fault, allow-listed in #80).
        edgeSwipeBack()
        XCTAssertTrue(gamePage.waitForExistence(timeout: 3), "the resumed viewer also sits above the game page")
    }

    /// #69 (owner, on device): going back from a session left its bottom section (the answer sheet, a separate
    /// presentation) on screen for a few seconds after the pop. It must leave with the viewer, by Back and by the
    /// edge swipe: nothing of it is left once the game page is up.
    func testPoppingTheViewerTakesTheAnswerSheetWithIt() {
        launch(["-emptyLibrary", "YES", "-seedSample", "YES"])
        XCTAssertTrue(sampleRow.waitForExistence(timeout: 5))
        sampleRow.tap()
        XCTAssertTrue(start.waitForExistence(timeout: 3))
        start.tap()
        let field = app.textFields["askField"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("what happens to my energy at end of turn if I have the battery\n")
        let close = app.buttons["closeAnswer"]
        XCTAssertTrue(close.waitForExistence(timeout: 8), "the answer sheet is up")

        for pop in [back, edgeSwipeBack] {
            // The pop returns once the app is idle (the transition done): nothing of the viewer may be left then.
            // UIKit removes the sheet only after the transition; its content must already be gone.
            pop()
            XCTAssertTrue(gamePage.exists, "back on the game page")
            XCTAssertFalse(close.exists, "the answer sheet left with the viewer")
            XCTAssertFalse(field.exists, "and the ask field")
            // Continue: the session's latest answer is on the sheet again.
            app.buttons["continueSession"].tap()
            XCTAssertTrue(close.waitForExistence(timeout: 5), "Continue shows the answer again")
        }
    }

    /// Empty list → Try the Sample opens its game page → Start Session → ask; back to the list (the game is in it);
    /// its row → Continue resumes the session with its answer.
    func testTrySampleOpenGoBackAndResume() {
        launch(["-emptyLibrary", "YES"])
        XCTAssertTrue(listBar.waitForExistence(timeout: 5), "the app opens on My Games")
        XCTAssertTrue(app.buttons["trySample"].waitForExistence(timeout: 5))
        app.buttons["trySample"].tap()
        XCTAssertTrue(start.waitForExistence(timeout: 5), "the new game's page")
        start.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars["Power plant rush"].exists)
        let field = app.textFields["askField"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap()
        field.typeText("what happens to my energy at end of turn if I have the battery\n")
        XCTAssertTrue(app.buttons["closeAnswer"].waitForExistence(timeout: 8))
        app.buttons["closeAnswer"].tap()
        back()
        XCTAssertTrue(gamePage.waitForExistence(timeout: 3))
        back()
        XCTAssertTrue(onMyGames())
        XCTAssertFalse(pdf.exists)
        XCTAssertTrue(sampleRow.waitForExistence(timeout: 3))
        XCTAssertTrue(sampleRow.label.contains("Opened"), "row shows when it was last used: \(sampleRow.label)")
        shot("02-list")
        sampleRow.tap()
        let resume = app.buttons["continueSession"]
        XCTAssertTrue(resume.waitForExistence(timeout: 3))
        resume.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 5))
        app.navigationBars.buttons["More"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Show Answer"].waitForExistence(timeout: 2), "the answer is still there")
        XCTAssertTrue(app.buttons["Questions"].exists)
        XCTAssertFalse(app.buttons["Settings"].exists, "Settings lives on My Games, not the viewer's ⋯")
    }

    /// #55: a PDF shared to the app while the viewer shows an answer (`-shareSample`: a copy in Documents/Inbox,
    /// then the same call as `onOpenURL`) opens "Add a Rulebook" over the answer sheet, from its own window;
    /// Cancel leaves the viewer and its answer as they were. Routing, batching and the inbox are unit-tested
    /// (`SharedFilesTests`); only the running app shows one sheet over another.
    func testSharedPDFOpensOverTheAnswer() {
        launchSample(["-present", "YES", "-noKey", "YES", "-shareSample", "YES"])
        let cancel = app.buttons["addRulebooksCancel"]
        XCTAssertTrue(cancel.waitForExistence(timeout: 5), "the review sheet opens over the viewer")
        XCTAssertTrue(app.navigationBars["Add a Rulebook"].exists)
        shot("s14-shared")
        XCTAssertTrue(waitHittable(cancel))
        cancel.tap()
        XCTAssertTrue(wait(cancel, "exists == false", timeout: 5), "Cancel closes the review")
        XCTAssertTrue(waitHittable(verdict, timeout: 5), "the answer sheet is still there, and nothing covers it")
        XCTAssertTrue(pdf.exists)
    }
}
