import XCTest
import AckshuallyCore
@testable import Ackshually

/// Who answers (`LiveAnswerProviders`) and what Settings saves (`SettingsModel`), with in-memory credentials.
@MainActor
final class DependenciesTests: XCTestCase {
    func testProviderChoice() {
        let none = LiveAnswerProviders(credentials: InMemoryCredentials(), settings: InMemorySettings())
        XCTAssertEqual(none.provider(isSample: true)?.route, .demo, "the sample still gets the scripted demo")
        XCTAssertNil(none.provider(isSample: false), "a real rulebook without a credential: nobody answers")
        XCTAssertNil(none.claudeRoute)

        let token = LiveAnswerProviders(credentials: InMemoryCredentials(devToken: "fake"), settings: InMemorySettings())
        XCTAssertEqual(token.provider(isSample: true)?.route, .server)
        // The server's answer engine (it joins the books, picks pages for a set too large to send whole and places
        // the highlights).
        XCTAssertTrue(token.provider(isSample: false)?.provider is ServerEngineProvider)
        XCTAssertEqual(token.serverHost, "ackshually.badyass.xyz")

        let demo = LiveAnswerProviders(credentials: InMemoryCredentials(devToken: "fake"), settings: InMemorySettings(demoAnswers: true))
        XCTAssertEqual(demo.provider(isSample: true)?.route, .demo, "Demo Answers wins over a credential")
        XCTAssertTrue(demo.provider(isSample: false)?.provider is DemoProvider)
    }

    /// Demo Answers is a developer setting: in Debug builds (these tests) it always applies.
    func testDemoAnswersIsADeveloperSetting() {
        XCTAssertTrue(SettingsSection.visible(debugBuild: false, developer: true).contains(.demoAnswers))
        XCTAssertFalse(SettingsSection.visible(debugBuild: false, developer: false).contains(.demoAnswers),
                       "everyone else gets real answers, whatever was stored")
        let demo = LiveAnswerProviders(credentials: InMemoryCredentials(devToken: "fake"),
                                       settings: InMemorySettings(demoAnswers: true, lastSessionDeveloper: false))
        XCTAssertEqual(demo.provider(isSample: false)?.route, .demo, "Debug build: Demo Answers applies")
    }

    func testSettingsSavesCredentialsAndDemoFlag() {
        let credentials = InMemoryCredentials()
        let settings = InMemorySettings()
        let model = SettingsModel(credentials: credentials, settings: settings)
        XCTAssertEqual(model.status.active, .none)
        model.save(" fake-override ", for: .tokenOverride)
        XCTAssertEqual(model.status.active, .tokenOverride)
        XCTAssertEqual(credentials.route, .server(proof: .token("fake-override"), url: URL(string: "https://ackshually.badyass.xyz")!))
        model.save(nil, for: .tokenOverride)
        XCTAssertEqual(model.status.active, .none)
        XCTAssertNil(credentials.route, "no token: no route (there is no direct-to-Anthropic mode)")

        model.demoAnswers = true
        XCTAssertTrue(settings.demoAnswers)
    }
}
