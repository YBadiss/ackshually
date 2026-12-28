import XCTest
import AckshuallyCore
@testable import Ackshually

@MainActor
final class InvitesModelTests: XCTestCase {
    private func failure(_ code: String) -> ClaudeAPIError {
        ClaudeAPIError(status: 403, body: #"{"type":"error","error":{"type":"permission_error","message":"m","code":"\#(code)"}}"#)
    }

    func testMakesALinkToShareUntilNoneAreLeft() async throws {
        let m = InvitesModel(inviting: ScriptedInviting(InviteLinks(links: [], left: 1)))
        await m.load(account: "u1")
        let made = await m.make(account: "u1")
        let link = try XCTUnwrap(made)
        XCTAssertEqual(m.content.invites?.links, [link])
        XCTAssertFalse(m.content.canInvite)
        let another = await m.make(account: "u1")
        XCTAssertNil(another)
        await m.cancel(link, account: "u1")
        XCTAssertEqual(m.content, InvitesContent(invites: InviteLinks(links: [], left: 1)))
    }

    func testCancellingALinkSomeoneJustUsedShowsTheListAgain() async {
        let m = InvitesModel(inviting: ScriptedInviting(Fixtures.invites.invites!))
        await m.load(account: "u1")
        await m.cancel(Fixtures.inviteLink("used"), account: "u1")
        XCTAssertEqual(m.content, Fixtures.invites)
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
        inviting.failure = failure("no_invites_left")
        let link = await m.make(account: "u1")
        XCTAssertNil(link)
        XCTAssertEqual(m.content.error, "You have no invitations left.")
        XCTAssertEqual(m.content.invites?.left, 5)
        XCTAssertFalse(m.content.isWorking)
    }
}
