import XCTest
@testable import Ackshually

/// The Settings footer's build line: what TestFlight builds and local builds say.
@MainActor
final class BuildInfoTests: XCTestCase {
    private let gb = Locale(identifier: "en_GB")

    func testTestFlightBuildShowsVersionBuildCommitAndDay() {
        let info = BuildInfo(info: ["CFBundleShortVersionString": "0.3.0", "CFBundleVersion": "42",
                                    "AckshuallyCommit": "abc1234", "AckshuallyBuildDate": "2026-11-28"])
        XCTAssertEqual(info.text(locale: gb), "Version 0.3.0 (42) · abc1234 · 28 Nov")
    }

    func testLocalBuildSaysDevAndHasNoDate() {
        // Base.xcconfig's defaults: the commit is "dev", the date is empty.
        let info = BuildInfo(info: ["CFBundleShortVersionString": "0.3.0", "CFBundleVersion": "1",
                                    "AckshuallyCommit": "dev", "AckshuallyBuildDate": ""])
        XCTAssertEqual(info.text(locale: gb), "Version 0.3.0 (1) · dev")
        XCTAssertEqual(BuildInfo(info: [:]).commit, "dev")
    }

    func testUnreadableDateIsLeftOut() {
        let info = BuildInfo(info: ["CFBundleShortVersionString": "0.3.0", "CFBundleVersion": "7",
                                    "AckshuallyCommit": "abc1234", "AckshuallyBuildDate": "$(ACKSHUALLY_BUILD_DATE)"])
        XCTAssertEqual(info.text(locale: gb), "Version 0.3.0 (7) · abc1234")
    }

    func testFixtureMatchesTheFooterExample() {
        XCTAssertEqual(Fixtures.buildInfo.text(locale: gb), "Version 0.3.0 (42) · abc1234 · 28 Nov")
    }

    /// The app's own Info.plist carries the keys (project.yml), so a build always has something to show.
    func testAppBundleHasTheKeys() {
        let info = Bundle(for: LibraryModel.self).infoDictionary ?? Bundle.main.infoDictionary ?? [:]
        XCTAssertNotNil(info["AckshuallyCommit"])
        XCTAssertFalse(BuildInfo.current.version.isEmpty)
    }
}
