import XCTest
import AckshuallyCore
@testable import Ackshually

@MainActor
final class InvitesModelTests: XCTestCase {
    private func failure(_ code: String) -> ClaudeAPIError {
        ClaudeAPIError(status: 403, body: #"{"type":"error","error":{"type":"permission_error","message":"m","code":"\#(code)"}}"#)
    }

    func testInvitingSomeone() async {
        let m = InvitesModel(inviting: ScriptedInviting(Invites(invites: [], left: 1)))
        await m.load(account: "u1")
        let sent = await m.invite(" ann@example.com ", account: "u1")
        XCTAssertTrue(sent)
        XCTAssertEqual(m.content, InvitesContent(invites: Invites(invites: [.init(email: "ann@example.com", joined: false)], left: 0), sentTo: "ann@example.com"))
        XCTAssertFalse(m.content.canInvite)
    }

    func testClosedOrSignedOutShowsNothing() async {
        let m = InvitesModel(inviting: ScriptedInviting(failure: failure("invites_closed")))
        await m.load(account: "u1")
        XCTAssertNil(m.content.invites)
        let open = InvitesModel(inviting: ScriptedInviting())
        await open.load(account: "u1")
        XCTAssertNotNil(open.content.invites)
        await open.load(account: nil)
        XCTAssertNil(open.content.invites)
    }

    func testAFailureSaysWhyAndKeepsTheList() async {
        let inviting = ScriptedInviting()
        let m = InvitesModel(inviting: inviting)
        await m.load(account: "u1")
        inviting.failure = failure("email_taken")
        let sent = await m.invite("ann@example.com", account: "u1")
        XCTAssertFalse(sent)
        XCTAssertEqual(m.content.error, "This person already has an account, or an invitation.")
        XCTAssertEqual(m.content.invites?.left, 5)
        XCTAssertFalse(m.content.isWorking)
    }
}
