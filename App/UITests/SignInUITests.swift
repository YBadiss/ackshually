import XCTest

/// Signing in at launch as a Release build does, against the stub: email, code (the sixth digit sends it), My Games; the
/// account is remembered by the Keychain; signing out asks again.
final class SignInUITests: UITestCase {
    private var stub: StubServer!

    override func setUp() async throws {
        try await super.setUp()
        stub = try StubServer(answerJSON: "{}")
    }

    override func tearDown() async throws {
        stub.stop()
        try await super.tearDown()
    }

    func testSignInThenOut() {
        app.launchArguments = ["-emptyLibrary", "YES", "-isolatedCredentials", "YES", "-serverURL", stub.url, "-requireAccount", "YES"]
        app.launch()
        let email = app.textFields["signInEmail"]
        XCTAssertTrue(email.waitForExistence(timeout: 10), "asked before anything else")
        XCTAssertFalse(app.buttons["addRulebook"].exists)
        email.tap()
        email.typeText("sam@example.com")
        app.buttons["sendCode"].tap()

        let code = app.textFields["signInCode"]
        XCTAssertTrue(code.waitForExistence(timeout: 5))
        code.tap()
        code.typeText("123456")
        XCTAssertTrue(app.buttons["settings"].waitForExistence(timeout: 10), "My Games")
        XCTAssertEqual(stub.seen.filter { $0.path == "/v1/auth/email/verify" }.count, 1, "sent once")

        app.buttons["settings"].tap()
        let account = app.buttons["account"]
        XCTAssertTrue(account.waitForExistence(timeout: 5))
        account.tap()
        app.buttons["signOut"].tap()
        let here = app.buttons["Sign Out on This Device"]
        XCTAssertTrue(here.waitForExistence(timeout: 3))
        here.tap()
        XCTAssertTrue(email.waitForExistence(timeout: 5), "asked again, Settings gone")
    }
}
