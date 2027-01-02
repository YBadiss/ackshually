import XCTest

/// One pass over every screen for the console check (`App/TestPlans/console-check.sh` runs Smoke and fails on
/// any app log line that isn't known system noise), so this test only has to visit each screen and state once:
/// launch, My Games with a cover, a game with an add-on (both books joined), its settings (the add-on out, a rename), a
/// question typed in Rules (keyboard up), its answer said in Talk, the photo menu, the past questions, back to Rules, Go to
/// Book in the title menu, the sheet at each detent, a question asked over the last answer, back to My Games, Add a Game, Settings.
final class ConsoleTourUITests: UITestCase {
    private var row: XCUIElement { app.buttons["game-power-plant-rush.pdf"] }
    private var field: XCUIElement { app.textFields["askField"] }

    private func back() {
        let bar = app.navigationBars.firstMatch
        let id = bar.buttons["BackButton"]
        (id.exists ? id : bar.buttons.element(boundBy: 0)).tap()
    }

    private func tap(_ id: String, _ what: String = "") {
        let b = app.buttons[id].firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: 5), "\(id) \(what)")
        b.tap()
    }

    private func ask(_ question: String) {
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText(question + "\n")
        XCTAssertTrue(wait(verdict, "exists == true", timeout: 10), "the answer")
    }

    private func close(_ id: String) {
        tap(id)
        XCTAssertTrue(wait(app.buttons[id], "exists == false", timeout: 5), "\(id) closes")
    }

    /// Talk is dark, its bar too: a game whose books were joined first opened with a black title (2027-01-02).
    private func assertTheTitleIsLight() {
        sleep(1)  // the push
        let bar = app.navigationBars.firstMatch, image = bar.screenshot().image
        let left = app.buttons["BackButton"].firstMatch.frame.maxX + 8, right = app.buttons["switchMode"].frame.minX - 16
        let scale = image.scale
        guard let title = image.cgImage?.cropping(to: CGRect(x: (left - bar.frame.minX) * scale, y: 0, width: (right - left) * scale,
                                                             height: bar.frame.height * scale)) else { return XCTFail("no title") }
        var pixels = [UInt8](repeating: 0, count: title.width * title.height)
        CGContext(data: &pixels, width: title.width, height: title.height, bitsPerComponent: 8, bytesPerRow: title.width,
                  space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)?
            .draw(title, in: CGRect(x: 0, y: 0, width: title.width, height: title.height))
        XCTAssertGreaterThan(pixels.max() ?? 0, 200, "white on dark")
    }

    func testTourEveryScreen() {
        app.launchArguments = ["-emptyLibrary", "YES", "-seedSampleSet", "YES", "-demo", "YES", "-demoPace", "0"]
        app.launch()

        // My Games, with the game's cover.
        XCTAssertTrue(app.navigationBars["My Games"].waitForExistence(timeout: 5))
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(row.label.contains("2 rulebooks"), row.label)
        row.tap()
        XCTAssertTrue(any("talkScreen").waitForExistence(timeout: 10), "both books joined")
        assertTheTitleIsLight()

        // Its settings: the add-on out and back in, a book's menu, the rename alert.
        tap("gameSettings")
        let solar = app.switches["addOn-solar-expansion.pdf"].firstMatch
        XCTAssertTrue(solar.waitForExistence(timeout: 5))
        for value in ["0", "1"] {
            solar.switches.firstMatch.tap()
            XCTAssertTrue(wait(solar, "value == %@", value))
        }
        tap("renameGame")
        tap("Cancel", "the alert")
        close("closeGameSettings")

        // A question, typed in Rules; its answer said in Talk (the phone's voice: no server here).
        tap("switchMode")
        XCTAssertTrue(pdf.waitForExistence(timeout: 10))
        ask("what happens to my energy at end of turn if I have the battery")
        tap("switchMode")
        XCTAssertTrue(any("shortAnswer").waitForExistence(timeout: 5))
        assertTheTitleIsLight()
        tap("say")
        XCTAssertTrue(wait(app.buttons["talk"], "label == %@", "Stop"))
        app.buttons["talk"].tap()
        XCTAssertTrue(wait(app.buttons["talk"], "label == %@", "Ask out loud"))
        // Adding a photo offers where from (no camera on the Simulator).
        tap("addPhoto")
        XCTAssertTrue(app.buttons["Choose a File"].waitForExistence(timeout: 3), "the photo menu")
        app.buttons["Choose a Photo"].tap()
        XCTAssertTrue(app.buttons["Cancel"].waitForExistence(timeout: 10), "the photo library")
        // Still loading, it ignores the first tap.
        for _ in 0..<4 where app.buttons["Cancel"].exists {
            app.buttons["Cancel"].firstMatch.tap()
            _ = wait(app.buttons["Cancel"].firstMatch, "exists == false", timeout: 2)
        }

        tap("questions")
        close("closeQuestions")

        // The whole answer over the rulebook; Go to Book in the title menu.
        tap("switchMode")
        XCTAssertTrue(pdf.waitForExistence(timeout: 10))
        XCTAssertTrue(waitForCard("Step 1 of 3"))
        openTitleMenu()
        let solarBook = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Solar Expansion")).firstMatch
        XCTAssertTrue(solarBook.waitForExistence(timeout: 3), "Go to Book in the title menu")
        solarBook.tap()

        // Each detent: collapsed, then expanded.
        func dragUntil(_ y: CGFloat, _ done: () -> Bool) {
            for _ in 0..<2 where !done() { drag(verdict, toY: y) }
        }
        let branch = app.buttons["branch-0"]
        dragUntil(0.98) { waitHittable(branch, false) }
        XCTAssertTrue(isOutOfReach(branch), "collapsed")
        dragUntil(0.05) { any("stepRow-0").exists }
        XCTAssertTrue(any("stepRow-0").exists, "expanded")

        // The next question, from there, then closed.
        ask("and with two batteries")
        close("closeAnswer")
        XCTAssertTrue(waitHittable(field), "the bar stays")

        // Back to My Games, Add a Game (keyboard up), Settings.
        back()
        tap("addRulebook")
        XCTAssertTrue(app.textFields["gameName"].waitForExistence(timeout: 3))
        app.buttons["addGameCancel"].tap()
        XCTAssertTrue(wait(app.textFields["gameName"], "exists == false", timeout: 3))
        tap("settings")
        XCTAssertTrue(app.navigationBars["Settings"].waitForExistence(timeout: 3))
        app.navigationBars["Settings"].buttons.firstMatch.tap()
        XCTAssertTrue(wait(app.navigationBars["Settings"], "exists == false", timeout: 3))
        XCTAssertTrue(row.waitForExistence(timeout: 3))
    }
}
