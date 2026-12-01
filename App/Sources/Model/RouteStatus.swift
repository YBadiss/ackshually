import Foundation

/// What Settings shows about the answer route: plain values, built by `CredentialAccess.status` (or fixtures).
struct RouteStatus: Equatable {
    var active: ActiveCredential
    var serverHost: String
    var tokenOverrideSaved = false
    /// How the last App Attest exchange went (nil before the first question).
    var attest: ServerSessions.AttestOutcome?

    var title: String {
        switch active {
        case .appAttest, .devToken, .tokenOverride: String(localized: "Answers by ackshually server", comment: "Settings: how questions are answered")
        case .none: String(localized: "No answer service set up", comment: "Settings: how questions are answered")
        }
    }

    var detail: String {
        switch active {
        case .appAttest:
            switch attest {
            case nil: String(localized: "App Attest · this device · \(serverHost)", comment: "Settings: the device proves it runs the app (App Attest is Apple's name); the server's host")
            case .attested(let subject): "App Attest · \(subject) · \(serverHost)"
            case .failed(let reason): String(localized: "App Attest failed: \(reason) · \(serverHost)", comment: "Settings: the server's reason (English), then its host")
            }
        case .devToken: String(localized: "Debug build token · \(serverHost)", comment: "Settings: the developer token built into a debug build; the server's host")
        case .tokenOverride: String(localized: "Developer token · \(serverHost)", comment: "Settings: a token pasted in Settings; the server's host")
        case .none:
            // Both strings stay outside `#if`, so a Debug build extracts the Release one into the catalog too.
            Self.isDebugBuild
                ? String(localized: "The sample rulebook still gets demo answers. Your own rulebooks need an access token (Developer, below).", comment: "Settings, debug builds")
                : String(localized: "The sample rulebook still gets demo answers. Your own rulebooks need this device to verify the app with Apple (App Attest), which it can't.", comment: "Settings")
        }
    }

    #if DEBUG
    private static let isDebugBuild = true
    #else
    private static let isDebugBuild = false
    #endif

    var footer: String? {
        switch active {
        case .appAttest, .devToken, .tokenOverride:
            String(localized: "Your rulebooks go to the ackshually server, which keeps them for a while and asks Claude for you. It holds the Anthropic key and a daily limit.", comment: "Settings footer")
        case .none: nil
        }
    }

    var systemImage: String {
        switch active {
        case .appAttest, .devToken, .tokenOverride: "checkmark.seal.fill"
        case .none: "exclamationmark.triangle.fill"
        }
    }

    var isSetUp: Bool { active != .none }
}
