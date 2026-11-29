import Foundation
import AckshuallyCore

/// Who answers a question about a rulebook: the server's answer engine, the scripted demo,
/// or nobody (a real rulebook without a credential: Settings opens). Live: `LiveAnswerProviders`; unit tests
/// inject a scripted provider, previews the instant demo.
protocol AnswerProviderFactory: Sendable {
    /// nil: no credential and not a demo-able rulebook.
    func provider(isSample: Bool) -> (provider: any AnswerProvider, route: AnswerRoute.Kind)?
    /// The route Claude would answer through: nil without a credential (the ⋯ menu then notes "Demo answers:
    /// no access token set").
    var claudeRoute: AnswerRoute.Kind? { get }
    /// Answer Details' "Answered by: ackshually server · host".
    var serverHost: String { get }
}

/// The server's answer engine with the token the credentials give; the scripted demo only for the sample
/// rulebook (or Demo Answers / `-demo YES`, a developer setting: ignored for everyone else).
struct LiveAnswerProviders: AnswerProviderFactory {
    /// The M1 answer config (`json` evidence, effort `low`: the server's engine defaults).
    static let model = "claude-sonnet-5-5"
    var credentials: any CredentialAccess
    var settings: any AppSettings

    func provider(isSample: Bool) -> (provider: any AnswerProvider, route: AnswerRoute.Kind)? {
        let demo = settings.demoAnswers
            && SettingsSection.visible(for: settings).contains(.demoAnswers)
        if !demo, let (route, auth) = credentials.routeAuth {
            // The server joins the books, picks pages when a set is too large to send whole, and places the
            // highlights.
            return (route.provider(model: Self.model, auth: auth), route.kind)
        }
        guard isSample || demo else { return nil }
        return (DemoProvider(answer: settings.demoAnswer ?? DemoProvider.batteryAnswer, pace: settings.demoPace), .demo)
    }

    var claudeRoute: AnswerRoute.Kind? { credentials.route?.kind }

    var serverHost: String { credentials.status.serverHost }
}
