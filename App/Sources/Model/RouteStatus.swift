import Foundation

/// What Settings shows about the answer route: plain values, built by `CredentialAccess.status` (or fixtures).
struct RouteStatus: Equatable {
    var active: ActiveCredential
    var serverHost: String
    var tokenOverrideSaved = false

    var title: String {
        switch active {
        case .account, .devToken, .tokenOverride: String(localized: "Answers by ackshually server", comment: "Settings: how questions are answered")
        case .none: String(localized: "No answer service set up", comment: "Settings: how questions are answered")
        }
    }

    var detail: String {
        switch active {
        case .account: String(localized: "Your account · \(serverHost)", comment: "Settings: answers go through the account; the server's host")
        case .devToken: String(localized: "Debug build token · \(serverHost)", comment: "Settings: the developer token built into a debug build; the server's host")
        case .tokenOverride: String(localized: "Developer token · \(serverHost)", comment: "Settings: a token pasted in Settings; the server's host")
        case .none:
            String(localized: "The sample rulebook still gets demo answers. Your own rulebooks need an access token (Developer, below).", comment: "Settings, debug builds")
        }
    }

    var footer: String? {
        switch active {
        case .account, .devToken, .tokenOverride:
            String(localized: "Your rulebooks go to the ackshually server, which keeps them for a while and asks Claude for you. It holds the Anthropic key and a daily limit.", comment: "Settings footer")
        case .none: nil
        }
    }

    var systemImage: String {
        switch active {
        case .account, .devToken, .tokenOverride: "checkmark.seal.fill"
        case .none: "exclamationmark.triangle.fill"
        }
    }

    var isSetUp: Bool { active != .none }
}
