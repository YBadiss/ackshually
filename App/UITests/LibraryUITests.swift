import XCTest

/// My Games → a game's ask screen → its rulebook, and back, on the running app. Adding, deleting, what is saved and what a
/// relaunch shows are unit-tested (`LibraryModelTests`, `SessionsModelTests`), the screens' layout in-process
/// (`AskScreenLayoutTests`).
final class LibraryUITests: UITestCase {
    private static let sampleRow = "game-power-plant-rush.pdf"

    private func launch(_ args: [String]) {
        app.launchArguments = ["-demo", "YES", "-demoPace", "0"] + args
        app.launch()
    }

    private var listBar: XCUIElement { app.navigationBars["My Games"] }
    private var sampleRow: XCUIElement { app.buttons[Self.sampleRow] }
    private var askScreen: XCUIElement { any("askScreen") }
    private var rulebook: XCUIElement { app.buttons["rulebook"] }
    private var shortAnswer: XCUIElement { any("shortAnswer") }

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

    private func onMyGames() -> Bool { app.buttons["addRulebook"].waitForExistence(timeout: 3) && !askScreen.exists }

    private func openGame() {
        XCTAssertTrue(sampleRow.waitForExistence(timeout: 5))
        sampleRow.tap()
        XCTAssertTrue(askScreen.waitForExistence(timeout: 5), "a tap is enough to ask")
    }

    private func ask() {
        let field = app.textFields["askField"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("what happens to my energy at end of turn if I have the battery")
        app.buttons["talk"].tap()
        XCTAssertTrue(shortAnswer.waitForExistence(timeout: 8))
    }

    /// #47: Back and the edge swipe go back one screen, from the questions and from the rulebook; the book button goes back
    /// too.
    func testBackByButtonAndEdgeSwipe() {
        launch(["-emptyLibrary", "YES", "-seedSample", "YES"])
        openGame()
        XCTAssertFalse(app.sheets.firstMatch.exists)
        back()
        XCTAssertTrue(onMyGames(), "Back returns to My Games")
        openGame()
        edgeSwipeBack()
        XCTAssertTrue(onMyGames(), "the edge swipe returns to My Games")

        openGame()
        for goBack in [back, edgeSwipeBack, { self.rulebook.tap() }] {
            rulebook.tap()
            XCTAssertTrue(pdf.waitForExistence(timeout: 5))
            goBack()
            XCTAssertTrue(wait(pdf, "exists == false", timeout: 3), "the rulebook is gone")
            XCTAssertTrue(askScreen.exists, "back on the questions")
        }
        edgeSwipeBack()
        XCTAssertTrue(onMyGames())
    }

    /// #69 (owner, on device): going back from the rulebook left the answer sheet, a separate presentation, on screen for a
    /// few seconds after the pop. It must leave with it, by Back and by the edge swipe.
    func testPoppingTheRulebookTakesTheAnswerSheetWithIt() {
        launch(["-emptyLibrary", "YES", "-seedSample", "YES"])
        openGame()
        ask()
        let close = app.buttons["closeAnswer"]
        for pop in [back, edgeSwipeBack] {
            app.buttons["seeRule"].tap()
            XCTAssertTrue(close.waitForExistence(timeout: 5), "the whole answer, over its rule")
            XCTAssertTrue(verdict.exists)
            // The pop returns once the app is idle (the transition done): nothing of the sheet may be left then.
            pop()
            XCTAssertTrue(askScreen.exists)
            XCTAssertFalse(close.exists, "the answer sheet left with the rulebook")
            XCTAssertTrue(shortAnswer.exists, "the short answer is still there")
        }
    }

    /// Ask, back to the list, and the game again: its last answer is there, and in Your Questions.
    func testOpenGoBackAndResume() {
        launch(["-emptyLibrary", "YES", "-seedSample", "YES"])
        XCTAssertTrue(listBar.waitForExistence(timeout: 5), "the app opens on My Games")
        openGame()
        XCTAssertTrue(app.navigationBars["Power plant rush"].exists)
        ask()
        back()
        XCTAssertTrue(onMyGames())
        XCTAssertTrue(sampleRow.label.contains("Opened"), "row shows when it was last used: \(sampleRow.label)")
        shot("02-list")
        openGame()
        XCTAssertTrue(shortAnswer.waitForExistence(timeout: 3), "the answer is still there")
        app.buttons["questions"].tap()
        let question = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "question-")).firstMatch
        XCTAssertTrue(question.waitForExistence(timeout: 3))
        question.tap()
        XCTAssertTrue(waitHittable(app.buttons["seeRule"], timeout: 5), "the list closes on the answer")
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
