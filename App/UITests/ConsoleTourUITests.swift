import XCTest

/// One pass over every screen for the console check (`App/TestPlans/console-check.sh` runs Smoke and fails on
/// any app log line that isn't known system noise), so this test only has to visit each screen and state once:
/// launch, My Games with a cover, a game with an add-on (S13: its page → Let's Play joins both books), Go to Book in
/// the title menu, back to the game page, the add-on unticked and a new session (ending the first, after the action
/// sheet), a demo question, ⋯ → Questions, Game Night and back, the sheet at each detent, typing in the follow-up field (keyboard up),
/// ⋯ → End Session (back to the game page, a past session), back to My Games, Add a Game, Settings.
final class ConsoleTourUITests: UITestCase {
    private var row: XCUIElement { app.buttons["game-power-plant-rush.pdf"] }
    private var start: XCUIElement { app.buttons["startSession"] }
    private var solar: XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Solar Expansion")).firstMatch
    }

    private func back() {
        let bar = app.navigationBars.firstMatch
        let id = bar.buttons["BackButton"]
        (id.exists ? id : bar.buttons.element(boundBy: 0)).tap()
    }

    private func moreMenu(_ item: String) {
        app.navigationBars.buttons["More"].firstMatch.tap()
        XCTAssertTrue(app.buttons[item].waitForExistence(timeout: 3), item)
        app.buttons[item].tap()
    }

    func testTourEveryScreen() {
        app.launchArguments = ["-emptyLibrary", "YES", "-seedSampleSet", "YES", "-demo", "YES", "-demoPace", "0"]
        app.launch()

        // My Games, with the game's cover.
        XCTAssertTrue(app.navigationBars["My Games"].waitForExistence(timeout: 5))
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(row.label.contains("2 rulebooks"), row.label)

        // The game's page; Let's Play joins both books.
        row.tap()
        XCTAssertTrue(start.waitForExistence(timeout: 5), "the game page")
        start.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 10))
        let bar = app.navigationBars.firstMatch
        // The title (a menu), not Back (also titled after the game page).
        let titled = bar.buttons.matching(NSPredicate(format: "label == %@ AND identifier != %@", "Power plant rush", "BackButton"))
        let title = titled.count > 0 ? titled.element(boundBy: titled.count - 1) : bar.staticTexts["Power plant rush"].firstMatch
        title.tap()
        XCTAssertTrue(solar.waitForExistence(timeout: 3), "Go to Book in the title menu")
        solar.tap()

        // Back, untick the add-on, Let's Play again: the action sheet ends the first session, the core book alone.
        back()
        XCTAssertTrue(start.waitForExistence(timeout: 3))
        solar.tap()
        XCTAssertTrue(wait(solar, "value == %@", "Not tonight"))
        start.tap()
        let confirm = app.buttons["confirmStartSession"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 3), "one ongoing session: it asks first")
        confirm.tap()
        XCTAssertTrue(pdf.waitForExistence(timeout: 10))

        // Ask (keyboard up), the answer sheet comes up at medium.
        let field = app.textFields["askField"]
        XCTAssertTrue(field.waitForExistence(timeout: 3))
        field.tap()
        field.typeText("what happens to my energy at end of turn if I have the battery\n")
        XCTAssertTrue(app.buttons["closeAnswer"].waitForExistence(timeout: 10))
        XCTAssertTrue(waitForCard("Step 1 of 3"))

        // ⋯ → Questions (the sheet at medium stays), then close it.
        moreMenu("Questions")
        XCTAssertTrue(app.buttons["closeQuestions"].waitForExistence(timeout: 3))
        app.buttons["closeQuestions"].tap()
        XCTAssertTrue(wait(app.buttons["closeQuestions"], "exists == false", timeout: 3))

        // Game Night over the answer: say it again (the phone's voice: no server here), and Show Me brings the answer back.
        app.buttons["openGameNight"].tap()
        XCTAssertTrue(app.buttons["talk"].waitForExistence(timeout: 3), "Game Night")
        XCTAssertTrue(wait(app.buttons["closeAnswer"], "exists == false", timeout: 3), "the answer's sheet is gone")
        app.buttons["sayAgain"].tap()
        XCTAssertTrue(wait(app.buttons["talk"], "label == %@", "Stop talking"))
        // Adding a photo offers where from (no camera on the Simulator).
        app.buttons["addPhoto"].tap()
        XCTAssertTrue(app.buttons["Choose a File"].waitForExistence(timeout: 3), "the photo menu")
        app.buttons["Choose a Photo"].tap()
        XCTAssertTrue(app.buttons["Cancel"].waitForExistence(timeout: 10), "the photo library")
        app.buttons["Cancel"].firstMatch.tap()
        // The bar's button switches to the rulebook and back; Show Me does it too.
        app.buttons["closeGameNight"].tap()
        XCTAssertTrue(app.buttons["openGameNight"].waitForExistence(timeout: 5), "the rulebook")
        app.buttons["openGameNight"].tap()
        XCTAssertTrue(app.buttons["showMe"].waitForExistence(timeout: 3))
        app.buttons["showMe"].tap()
        XCTAssertTrue(app.buttons["closeAnswer"].waitForExistence(timeout: 5), "the answer again")

        // Each detent: collapsed, expanded (type a follow-up there; the keyboard comes up over the sheet).
        func dragUntil(_ y: CGFloat, _ done: () -> Bool) {
            for _ in 0..<2 where !done() { drag(verdict, toY: y) }
        }
        let branch = app.buttons["branch-0"]
        dragUntil(0.98) { waitHittable(branch, false) }
        XCTAssertTrue(isOutOfReach(branch), "collapsed")
        let followUp = app.textFields["followUpField"]
        dragUntil(0.05) { waitHittable(followUp) }
        XCTAssertTrue(followUp.isHittable, "the follow-up field shows when expanded")
        followUp.tap()
        followUp.typeText("and with two batteries")
        XCTAssertTrue(app.buttons["send"].waitForExistence(timeout: 2))

        // Close the answer, End Session: back on the game page, with past sessions.
        app.buttons["closeAnswer"].tap()
        moreMenu("End Session")
        XCTAssertTrue(start.waitForExistence(timeout: 3), "back on the game page")
        XCTAssertFalse(app.buttons["continueSession"].exists, "nothing ongoing")
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "pastSession-")).firstMatch.exists)

        // Back to My Games, Add a Game (keyboard up), Settings.
        back()
        XCTAssertTrue(app.buttons["addRulebook"].waitForExistence(timeout: 3))
        app.buttons["addRulebook"].tap()
        XCTAssertTrue(app.textFields["gameName"].waitForExistence(timeout: 3))
        app.buttons["addGameCancel"].tap()
        XCTAssertTrue(wait(app.textFields["gameName"], "exists == false", timeout: 3))
        XCTAssertTrue(app.buttons["settings"].waitForExistence(timeout: 3))
        app.buttons["settings"].tap()
        XCTAssertTrue(app.navigationBars["Settings"].waitForExistence(timeout: 3))
        app.navigationBars["Settings"].buttons.firstMatch.tap()
        XCTAssertTrue(wait(app.navigationBars["Settings"], "exists == false", timeout: 3))
        XCTAssertTrue(row.waitForExistence(timeout: 3))
    }
}
