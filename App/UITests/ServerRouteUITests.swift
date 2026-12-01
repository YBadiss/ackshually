import XCTest

/// The answer route through the ackshually server, against a local stub (`StubServer`) with fake tokens
/// injected by Debug-only launch arguments. Never the real server, never a real token. Error messages
/// (401, 429) and Open Settings are unit-tested (`AnswerRouteTests`, `AnswerSessionTests`, `AnswerLayoutTests`).
final class ServerRouteUITests: UITestCase {
    private var stub: StubServer!
    private var pdfPath = ""

    private static let answer: [String: Any] = [
        "restated_question": "Can I pass on my turn?", "verdict": "Yes, you may pass.", "confidence": "stated",
        "branches": [], "assumptions": [], "needs_web": false,
        "steps": [["title": "Turns", "text": "Players take turns.",
                   "evidence": [["page": 1, "quote": "Players take turns.", "box": NSNull()]]]],
    ]

    override func setUp() async throws {
        try await super.setUp()
        let json = String(decoding: try JSONSerialization.data(withJSONObject: Self.answer), as: UTF8.self)
        stub = try StubServer(answerJSON: json)
        // A rulebook that isn't the sample, so the demo provider never answers it.
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("server-route-\(UUID().uuidString).pdf")
        try UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 612, height: 792)).pdfData { ctx in
            ctx.beginPage()
            ("Some other game. Players take turns." as NSString).draw(at: CGPoint(x: 72, y: 72), withAttributes: [.font: UIFont.systemFont(ofSize: 14)])
        }.write(to: url)
        pdfPath = url.path
    }

    override func tearDown() async throws {
        stub.stop()
        try await super.tearDown()
    }

    /// `token` stands in for the Debug build's developer token (the simulator can't attest); nil = none.
    private func launch(token: String?, ask: String? = "Can I pass?") {
        var args = ["-pdfPath", pdfPath, "-isolatedCredentials", "YES", "-serverURL", stub.url]
        if let token { args += ["-devToken", token] }
        if let ask { args += ["-ask", ask] }
        app.launchArguments = args
        app.launch()
    }

    private func openMenu(_ item: String) {
        app.navigationBars.buttons["More"].firstMatch.tap()
        app.buttons[item].tap()
    }

    /// Exchanged the token for a session (`/v1/auth/dev`), then asked the server's engine with the session; the
    /// rulebook was uploaded once, after the server said it didn't have it (checked with HEAD first).
    private func assertSentToServer(token: String, file: StaticString = #filePath, line: UInt = #line) {
        let exchanges = stub.seen.filter { $0.path == "/v1/auth/dev" }
        XCTAssertEqual(exchanges.count, 1, "one exchange, then the session is reused", file: file, line: line)
        XCTAssertTrue(exchanges.first?.body.contains(#""token":"\#(token)""#) ?? false, file: file, line: line)
        XCTAssertNil(exchanges.first?.headers["authorization"], file: file, line: line)
        let posts = stub.seen.filter { $0.path == "/v1/answer" }
        XCTAssertFalse(posts.isEmpty, "no request reached the stub", file: file, line: line)
        // Once: the viewer's book preparation (#56) and an answer that gets there first share one upload
        // (`RulebookServer.upload`).
        let puts = stub.seen.filter { $0.method == "PUT" && $0.path == "/v1/rulebooks" }.count
        XCTAssertEqual(puts, 1, "uploads", file: file, line: line)
        XCTAssertTrue(stub.seen.contains { $0.method == "HEAD" && $0.path.hasPrefix("/v1/rulebooks/") }, file: file, line: line)
        for r in stub.seen where r.path != "/v1/auth/dev" {
            XCTAssertEqual(r.headers["authorization"], "Bearer acks_\(token)", file: file, line: line)
            XCTAssertNil(r.headers["x-api-key"], file: file, line: line)
        }
    }

    /// The simulator's route: the Debug build's developer token, exchanged for a session, answers through the
    /// server; Answer Details and Settings both say so.
    func testDevTokenAnswersThroughServer() {
        launch(token: "fake-ok")
        XCTAssertTrue(app.staticTexts["verdict"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.staticTexts["verdict"].label, "Yes, you may pass.")
        assertSentToServer(token: "fake-ok")
        XCTAssertTrue(app.buttons["closeAnswer"].waitForExistence(timeout: 5))

        openMenu("Answer Details")
        let route = app.staticTexts["answerRoute"]
        XCTAssertTrue(route.waitForExistence(timeout: 3))
        XCTAssertTrue(route.label.hasSuffix("ackshually server · 127.0.0.1"), route.label)
        app.buttons["closeAnswerDetails"].tap()

        app.buttons["closeAnswer"].tap()
        // Settings lives on My Games (S1): Back, then the gear.
        app.navigationBars.buttons["My Games"].firstMatch.tap()
        app.buttons["settings"].tap()
        let active = app.staticTexts["activeRoute"]
        XCTAssertTrue(active.waitForExistence(timeout: 3))
        XCTAssertEqual(active.label, "Answers by ackshually server")
        XCTAssertEqual(app.staticTexts["activeRouteDetail"].label, "Debug build token · 127.0.0.1")
        // The developer options stay folded away when the app is set up.
        XCTAssertFalse(any("tokenOverrideField").exists)
    }

    /// No developer token: asking opens Settings with the question kept; a token override saved there becomes
    /// the active route and answers through the server.
    func testTokenOverrideBecomesActiveRoute() {
        launch(token: nil)
        let active = app.staticTexts["activeRoute"]
        XCTAssertTrue(active.waitForExistence(timeout: 5))
        XCTAssertEqual(active.label, "No answer service set up")
        let field = app.secureTextFields["tokenOverrideField"]
        XCTAssertTrue(field.waitForExistence(timeout: 3), "Developer section is open when nothing is set up")
        field.tap()
        field.typeText("fake-ok")
        app.buttons["tokenOverrideField.save"].tap()
        // The keyboard stays up and the Form keeps the field in view: the route row at the top has left the
        // lazy list (#17: "activeRoute" not found after Save). Scroll back up to it.
        let form = app.collectionViews.firstMatch
        for _ in 0..<3 where !app.staticTexts["activeRoute"].exists { form.swipeDown() }
        XCTAssertTrue(app.staticTexts["activeRoute"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["activeRoute"].label, "Answers by ackshually server")
        XCTAssertEqual(app.staticTexts["activeRouteDetail"].label, "Developer token · 127.0.0.1")
        XCTAssertTrue(app.buttons["tokenOverrideField.remove"].exists)
        app.buttons["closeSettings"].tap()

        // The question was kept in the ask field: send it.
        let send = app.buttons["send"]
        XCTAssertTrue(send.waitForExistence(timeout: 3))
        send.tap()
        XCTAssertTrue(app.staticTexts["verdict"].waitForExistence(timeout: 10))
        assertSentToServer(token: "fake-ok")
    }

    /// Find Online (S15) against the stub, as the owner uses it: Cancel closes the sheet (it didn't, #57); then search,
    /// Open in Browser on a result and Done, which closes only the browser (it closed the whole sheet: owner's
    /// TestFlight report), Download 2, each file's steps, and one Create Woodland Court, which closes the sheet on the
    /// new game's page.
    /// The books are never uploaded: the server processed them.
    func testFindOnlineCreatesTheGame() {
        app.launchArguments = ["-emptyLibrary", "YES", "-isolatedCredentials", "YES", "-serverURL", stub.url, "-devToken", "fake-ok"]
        app.launch()
        func openFindOnline() {
            let add = app.buttons["addRulebook"]
            XCTAssertTrue(add.waitForExistence(timeout: 10))
            add.tap()
            app.buttons["findOnline"].tap()
        }
        openFindOnline()
        let query = app.textFields["findQuery"]
        XCTAssertTrue(query.waitForExistence(timeout: 5))
        app.buttons["findCancel"].tap()
        XCTAssertTrue(waitGone(query), "Cancel closes the sheet")

        openFindOnline()
        XCTAssertTrue(query.waitForExistence(timeout: 5))
        query.tap()
        query.typeText("Woodland Court\n")
        let download = app.buttons["findDownload"]
        XCTAssertTrue(download.waitForExistence(timeout: 10))
        XCTAssertTrue(waitFor(download, \.label, "Download 2 Books"), download.label)

        // Look at a result in the in-app browser, then Done: back on the results, ticks as they were.
        let preview = app.buttons["preview-woodland-law.pdf"]
        XCTAssertTrue(preview.waitForExistence(timeout: 5))
        preview.tap()
        let done = app.buttons["Done"]
        XCTAssertTrue(done.waitForExistence(timeout: 15), "the browser is up")
        done.tap()
        XCTAssertTrue(waitGone(done), "the browser closes")
        XCTAssertTrue(download.waitForExistence(timeout: 5), "still on the results")
        XCTAssertEqual(download.label, "Download 2 Books", "ticks kept")
        XCTAssertTrue(query.exists)

        download.tap()

        let create = app.buttons["confirmFound"]
        XCTAssertTrue(create.waitForExistence(timeout: 15), "the confirm step comes by itself")
        XCTAssertEqual(create.label, "Create Woodland Court", "the checkmark's label")
        create.tap()
        XCTAssertTrue(waitGone(create), "the sheet closes")
        XCTAssertTrue(app.navigationBars["Woodland Court"].waitForExistence(timeout: 5) || app.staticTexts["Woodland Court"].waitForExistence(timeout: 5),
                      "on the new game's page")
        XCTAssertEqual(stub.seen.filter { $0.path == "/v1/rulebooks/import" }.count, 2, "one import per ticked book")
        XCTAssertFalse(stub.seen.contains { $0.method == "PUT" }, "never uploaded")
    }

    private func waitGone(_ e: XCUIElement, timeout: TimeInterval = 5) -> Bool {
        let end = Date().addingTimeInterval(timeout)
        while e.exists && Date() < end { RunLoop.current.run(until: Date().addingTimeInterval(0.1)) }
        return !e.exists
    }

    private func waitFor(_ e: XCUIElement, _ key: KeyPath<XCUIElement, String>, _ value: String, timeout: TimeInterval = 10) -> Bool {
        let end = Date().addingTimeInterval(timeout)
        while e[keyPath: key] != value && Date() < end { RunLoop.current.run(until: Date().addingTimeInterval(0.1)) }
        return e[keyPath: key] == value
    }
}
