import XCTest
import AckshuallyCore
@testable import Ackshually

/// Signing in, out, and deleting the account (#141), against a scripted server.
@MainActor
final class AccountModelTests: XCTestCase {
    override func setUp() async throws { AuthRouteStub.state.withLock { $0 = .init() } }

    private var seen: [String] { AuthRouteStub.state.withLock { $0.seen } }

    private func model(_ signedIn: SignedIn? = nil, settings: InMemorySettings = InMemorySettings(), required: Bool = true) -> AccountModel {
        let c = AuthRouteStub.credentials(signedIn, settings: settings)
        return AccountModel(accounts: c.sessions.accounts, credentials: c, settings: settings, isRequired: required)
    }

    func testEmailThenCodeOpensTheApp() async {
        let settings = InMemorySettings()
        let m = model(settings: settings)
        XCTAssertTrue(m.mustSignIn)
        await m.sendCode(to: " sam@example.com ")
        XCTAssertEqual(m.content.codeSentTo, "sam@example.com")
        AuthRouteStub.state.withLock { $0.admin = true }
        await m.signIn(code: "123456")
        XCTAssertFalse(m.mustSignIn)
        XCTAssertEqual(m.content, AccountContent(account: AuthRouteStub.signedIn.account))
        XCTAssertTrue(settings.lastSessionAdmin, "Settings has its sections right away")
    }

    func testAWrongCodeCanBeTriedAgainAndANewCodeReplacesTheFirst() async {
        let m = model()
        await m.sendCode(to: "sam@example.com")
        await m.signIn(code: "000000")
        XCTAssertTrue(m.mustSignIn)
        XCTAssertEqual(m.content.codeSentTo, "sam@example.com", "still on the code")
        XCTAssertEqual(m.content.error, "Wrong or expired code. Check the latest email, or send a new code.")
        await m.sendCode(to: "sam@example.com")
        XCTAssertNil(m.content.error)
        await m.signIn(code: "123456")
        XCTAssertFalse(m.mustSignIn)
        XCTAssertTrue(AuthRouteStub.state.withLock { $0.bodies }.contains { $0.contains("123456") && $0.contains("\"r3\"") }, "with the latest request")
    }

    func testOpenedFromTheWebsite() async throws {
        let m = model()
        await m.signIn(pass: "old")
        XCTAssertTrue(m.mustSignIn)
        XCTAssertTrue(try XCTUnwrap(m.content.error).hasPrefix("This link was already used"))
        await m.signIn(pass: "good-pass")
        XCTAssertEqual(m.content, AccountContent(account: AuthRouteStub.signedIn.account))
        let calls = seen.count
        await m.signIn(pass: "good-pass")
        XCTAssertEqual(seen.count, calls, "someone signed in stays who they are")
    }

    func testOnlyTheWebsitesLinkSignsIn() throws {
        func link(_ s: String) throws -> AppLink? { AppLink(try XCTUnwrap(URL(string: s))) }
        XCTAssertEqual(try link("ackshually://signin/a_B-9"), .signIn(pass: "a_B-9"))
        for other in ["ackshually://signin", "ackshually://signin/", "ackshually://games/1", "https://signin/a", "file:///signin/a.pdf"] {
            XCTAssertNil(try link(other), other)
        }
    }

    func testOfflineSaysSoAndStaysOnTheEmail() async {
        AuthRouteStub.state.withLock { $0.offline = true }
        let m = model()
        await m.sendCode(to: "sam@example.com")
        XCTAssertNil(m.content.codeSentTo)
        XCTAssertEqual(m.content.error, "Couldn't reach the server. Check your connection and try again.")
        XCTAssertFalse(m.content.isWorking)
    }

    func testChangingTheEmailGoesBack() async {
        let m = model()
        await m.sendCode(to: "sam@example.com")
        m.changeEmail()
        XCTAssertNil(m.content.codeSentTo)
        await m.signIn(code: "123456")
        XCTAssertTrue(m.mustSignIn, "the first code's request is forgotten")
    }

    func testSigningOutHereWorksOfflineEverywhereDoesNot() async {
        AuthRouteStub.state.withLock { $0.offline = true }
        let settings = InMemorySettings(lastSessionAdmin: true)
        let m = model(AuthRouteStub.signedIn, settings: settings)
        await m.signOut(.everywhere)
        XCTAssertFalse(m.mustSignIn)
        XCTAssertNotNil(m.content.error)
        await m.signOut(.here)
        XCTAssertTrue(m.mustSignIn)
        XCTAssertFalse(settings.lastSessionAdmin, "the next person isn't an admin")
    }

    func testDeletingTheAccountErasesItThenSignsOut() async {
        let m = model(AuthRouteStub.signedIn)
        await m.delete()
        XCTAssertEqual(seen, ["/v1/auth/refresh", "/v1/account"])
        XCTAssertTrue(m.mustSignIn)
    }

    func testADeletionThatFailsKeepsTheAccount() async {
        AuthRouteStub.state.withLock { $0.offline = true }
        let m = model(AuthRouteStub.signedIn)
        await m.delete()
        XCTAssertFalse(m.mustSignIn)
        XCTAssertNotNil(m.content.error)
    }

    /// Signed out from another device: the next question finds out, and the app asks to sign in.
    func testTheServerEndingTheSignInShowsTheSignInScreen() async throws {
        let c = AuthRouteStub.credentials(AuthRouteStub.signedIn)
        let m = AccountModel(accounts: c.sessions.accounts, credentials: c, settings: InMemorySettings(), isRequired: true)
        let following = Task { await m.follow() }
        defer { following.cancel() }
        AuthRouteStub.state.withLock { $0.signedOut = true }
        await c.refreshSession()
        for _ in 0..<100 where !m.mustSignIn { try await Task.sleep(for: .milliseconds(10)) }
        XCTAssertTrue(m.mustSignIn)
    }

    func testDebugBuildsWithATokenDontAsk() {
        XCTAssertFalse(model(required: false).mustSignIn)
    }
}
