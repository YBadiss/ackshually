import XCTest
import SwiftUI
@testable import Ackshually

/// Signing in (S17) and the account page: every control is on screen and inside the margins, on a small iPhone and at the
/// largest text size too.
@MainActor
final class SignInLayoutTests: XCTestCase {
    private var host: HostedView?

    override func tearDown() async throws { host?.close(); host = nil }

    private func show(_ size: CGSize, _ type: DynamicTypeSize = .large, dark: Bool = false, @ViewBuilder _ view: () -> some View) async -> HostedView {
        let h = HostedView(size: size, typeSize: type, dark: dark, safeArea: true) { NavigationStack { view() } }
        host = h
        await h.settle()
        return h
    }

    func testEachStepShowsItsControls() async throws {
        let cases: [(AccountContent, [String])] = [
            (AccountContent(error: "Couldn't reach the server."), ["signInEmail", "sendCode", "accountError"]),
            (AccountContent(codeSentTo: "sam@example.com", error: "Wrong or expired code."), ["signInCode", "submitCode", "resendCode", "changeEmail", "accountError"]),
        ]
        for (size, type) in [(CGSize(width: 375, height: 667), DynamicTypeSize.large), (CGSize(width: 402, height: 2400), .accessibility5)] {
            for (content, ids) in cases {
                let h = await show(size, type) { SignInView(content: content, actions: AccountActions()) }
                var last: CGFloat = 0
                for id in ids {
                    let f = try XCTUnwrap(h.frame(id), "\(id) at \(type)")
                    XCTAssertGreaterThanOrEqual(f.minX, 16, id)
                    XCTAssertLessThanOrEqual(f.maxX, size.width - 16, id)
                    XCTAssertGreaterThan(f.minY, last, id)
                    last = f.minY
                }
                h.close()
            }
        }
    }

    /// iOS can fill the code in twice, and each try counts on the server: the same digits go by themselves once.
    func testACodeFilledInTwiceIsSentOnce() async throws {
        var sent: [String] = []
        let h = await show(CGSize(width: 402, height: 874)) {
            Form { CodeStep(email: "sam@example.com", isWorking: false, onSubmit: { sent.append($0) }, onResend: {}, onChangeEmail: {}) }
        }
        let field = try XCTUnwrap(textField(in: h.window))
        func fill(_ code: String) async {
            field.text = code
            field.sendActions(for: .editingChanged)
            await h.settle()
        }
        await fill("123456")
        XCTAssertEqual(sent, ["123456"])
        await fill("")
        await fill("123456")
        await fill("123 456")
        XCTAssertEqual(sent, ["123456"], "the same code again")
        await fill("654321")
        XCTAssertEqual(sent, ["123456", "654321"], "another code goes by itself")
    }

    private func textField(in view: UIView) -> UITextField? {
        (view as? UITextField) ?? view.subviews.lazy.compactMap { self.textField(in: $0) }.first
    }

    func testTheAccountPage() async throws {
        let h = await show(CGSize(width: 375, height: 667), dark: true) { AccountView(account: Fixtures.account, content: AccountContent(library: .waiting), actions: AccountActions()) }
        XCTAssertTrue(h.elements.contains { $0.label.contains("sam@example.com") })
        let out = try XCTUnwrap(h.frame("signOut")), delete = try XCTUnwrap(h.frame("deleteAccount"))
        XCTAssertGreaterThan(delete.minY, out.maxY)
    }

    func testInvitingPeople() async throws {
        for (size, type) in [(CGSize(width: 375, height: 667), DynamicTypeSize.large), (CGSize(width: 402, height: 2400), .accessibility5)] {
            let h = await show(size, type) { InvitesView(content: Fixtures.invites, actions: InviteActions()) }
            for id in ["inviteSomeone", "invitesLeft", "invite-a", "invite-b", "shareInvite-b"] {
                let f = try XCTUnwrap(h.frame(id), "\(id) at \(type)")
                XCTAssertGreaterThanOrEqual(f.minX, 16, id)
                XCTAssertLessThanOrEqual(f.maxX, size.width - 16, id)
            }
            h.close()
        }
    }

    /// Without an account a Release build shows the sign-in screen, not My Games.
    func testTheRootAsksToSignInFirst() async throws {
        for required in [true, false] {
            let d = AppDependencies.inMemory(requiresAccount: required)
            let h = HostedView(size: CGSize(width: 402, height: 874), safeArea: true) {
                RootScreen(library: LibraryFixtures.model(), voice: AskController(), account: AccountModel(dependencies: d))
            }
            host = h
            await h.settle()
            XCTAssertEqual(h.frame("signInEmail") != nil, required)
            XCTAssertEqual(h.frame("addRulebook") != nil, !required)
            h.close()
        }
    }
}
