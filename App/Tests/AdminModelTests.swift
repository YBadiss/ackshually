import XCTest
import AckshuallyCore
@testable import Ackshually

/// Settings › Admin's model against a scripted server (decision 2026-12-05-admin-usage-and-caps): loading, each kind of
/// change and what it sends, and failures.
@MainActor
final class AdminModelTests: XCTestCase {
    func testRefreshLoadsTheUsage() async {
        let model = AdminModel(admin: ScriptedAdministration())
        XCTAssertNil(model.usage)
        await model.refresh()
        XCTAssertEqual(model.usage, Fixtures.adminUsage)
        XCTAssertEqual(model.subjects.first?.subject, "user:6f1d2c3b-0000-4000-8000-000000000001")
        XCTAssertFalse(model.isLoading)
        XCTAssertNil(model.error)
    }

    func testWithoutAServerNothingIsAsked() async {
        let model = AdminModel(admin: ScriptedAdministration(available: false))
        await model.refresh()
        XCTAssertNil(model.usage)
        XCTAssertNil(model.error)
    }

    func testSavingADeviceSendsItsLabelAndCap() async {
        let server = ScriptedAdministration()
        let model = AdminModel(admin: server)
        await model.refresh()
        let saved = await model.saveSubject("device:b4cac9cb5f3b", label: "  Friend 2 ", capUSD: 1.5)
        XCTAssertTrue(saved)
        XCTAssertEqual(server.changes, [CapsChange(subjects: [.init(subject: "device:b4cac9cb5f3b", dailyCapUSD: .set(1.5), label: .set("Friend 2"))])])
        let row = model.subjects.first { $0.subject == "device:b4cac9cb5f3b" }
        XCTAssertEqual(row?.label, "Friend 2")
        XCTAssertEqual(row?.capUSD, 1.5)
        XCTAssertEqual(row?.capOverride, true)
    }

    func testUseDefaultAndAnEmptyLabelReset() async {
        let server = ScriptedAdministration()
        let model = AdminModel(admin: server)
        await model.saveSubject("user:6f1d2c3b-0000-4000-8000-000000000002", label: " ", capUSD: nil)
        XCTAssertEqual(server.changes, [CapsChange(subjects: [.init(subject: "user:6f1d2c3b-0000-4000-8000-000000000002", dailyCapUSD: .reset, label: .reset)])])
        let row = model.subjects.first { $0.subject == "user:6f1d2c3b-0000-4000-8000-000000000002" }
        XCTAssertNil(row?.label)
        XCTAssertEqual(row?.capUSD, 5, "back to the default")
        XCTAssertEqual(row?.capOverride, false)
    }

    func testDefaultAndTotalCaps() async {
        let server = ScriptedAdministration()
        let model = AdminModel(admin: server)
        await model.setDefaultCap(3)
        await model.setTotalCap(30)
        XCTAssertEqual(model.usage?.defaultCap.usd, 3)
        XCTAssertEqual(model.usage?.total.usd, 30)
        XCTAssertEqual(model.subjects.first { $0.subject == "user:6f1d2c3b-0000-4000-8000-000000000001" }?.capUSD, 3, "devices on the default follow it")
        XCTAssertEqual(model.subjects.first { $0.subject == "user:6f1d2c3b-0000-4000-8000-000000000002" }?.capUSD, 2, "a device's own cap stays")
        await model.setTotalCap(nil)
        XCTAssertEqual(server.changes, [CapsChange(defaultCapUSD: .set(3)), CapsChange(totalCapUSD: .set(30)), CapsChange(totalCapUSD: .reset)])
        XCTAssertEqual(model.usage?.total.usd, 20)
        XCTAssertEqual(model.usage?.total.override, false)
    }

    func testFailuresAreShownAndAChangeThatFailsIsNotSaved() async {
        let forbidden = ClaudeAPIError(status: 403, body: #"{"type":"error","error":{"type":"permission_error","message":"Not an admin"}}"#)
        let model = AdminModel(admin: ScriptedAdministration(failure: forbidden), usage: Fixtures.adminUsage)
        await model.refresh()
        XCTAssertEqual(model.error, String(localized: "This device isn't an admin."))
        XCTAssertEqual(model.usage, Fixtures.adminUsage, "the last usage stays")
        let saved = await model.setTotalCap(50)
        XCTAssertFalse(saved, "the editor stays open")

        let offline = AdminModel(admin: ScriptedAdministration(failure: URLError(.notConnectedToInternet)))
        await offline.refresh()
        XCTAssertEqual(offline.error, String(localized: "Couldn't reach the server."))
    }
}
