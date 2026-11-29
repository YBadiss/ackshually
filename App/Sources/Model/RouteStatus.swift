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
        case .appAttest, .devToken, .tokenOverride: "Answers by ackshually server"
        case .none: "No answer service set up"
        }
    }

    var detail: String {
        switch active {
        case .appAttest:
            switch attest {
            case nil: "App Attest · this device · \(serverHost)"
            case .attested(let subject): "App Attest · \(subject) · \(serverHost)"
            case .failed(let reason): "App Attest failed: \(reason) · \(serverHost)"
            }
        case .devToken: "Debug build token · \(serverHost)"
        case .tokenOverride: "Developer token · \(serverHost)"
        case .none:
            #if DEBUG
            "The sample rulebook still gets demo answers. Your own rulebooks need an access token (Developer, below)."
            #else
            "The sample rulebook still gets demo answers. Your own rulebooks need this device to verify the app with Apple (App Attest), which it can't."
            #endif
        }
    }

    var footer: String? {
        switch active {
        case .appAttest, .devToken, .tokenOverride:
            "Your rulebooks go to the ackshually server, which keeps them for a while and asks Claude for you. It holds the Anthropic key and a daily limit."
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
