import Foundation
import AckshuallyCore

/// Where a question goes: the answer engine on the ackshually server (it holds the Anthropic key, joins the
/// books, asks Claude and places the highlights), with the proof the app exchanges for a session token
/// (`Server/README.md` › How a client authenticates). The credential never appears in `description`, so a
/// route can be logged.
enum AnswerRoute: Hashable, Sendable, CustomStringConvertible {
    case server(proof: Proof, url: URL)

    /// What the app shows the server to get a session.
    enum Proof: Hashable, Sendable {
        /// The account this device is signed in to: the only credential a Release build has.
        case account(id: String)
        /// A developer token (`/v1/auth/dev`), Debug builds only: the simulator, a token saved in Settings.
        case token(String)
    }

    enum Kind: String, Codable, Sendable {
        case server, demo

        var title: String {
            switch self {
            case .server: String(localized: "ackshually server", comment: "Answer Details: who answered")
            case .demo: String(localized: "Demo answers", comment: "Answer Details: who answered (scripted demo, no server)")
            }
        }

        /// Answer Details' "Answered by" row.
        func label(serverHost: String) -> String { self == .server ? "\(title) · \(serverHost)" : title }
    }

    /// The account when signed in; else the developer token, else a token override (Debug builds); otherwise none
    /// (Settings opens).
    static func resolve(accountID: String?, devToken: String?, tokenOverride: String?, serverURL: URL) -> AnswerRoute? {
        if let accountID { return .server(proof: .account(id: accountID), url: serverURL) }
        guard let token = devToken.nonEmpty ?? tokenOverride.nonEmpty else { return nil }
        return .server(proof: .token(token), url: serverURL)
    }

    var kind: Kind { .server }

    var url: URL {
        switch self {
        case .server(_, let url): url
        }
    }

    var proof: Proof {
        switch self {
        case .server(let proof, _): proof
        }
    }

    /// The server's answer engine (`ServerEngineProvider`), with the route's session source.
    func provider(model: String, auth: any SessionTokenSource) -> any AnswerProvider {
        ServerEngineProvider(config: .init(baseURL: url, auth: auth, model: model))
    }

    var description: String {
        switch proof {
        case .account: "server \(url.absoluteString) (account)"
        case .token: "server \(url.absoluteString) (developer token)"
        }
    }
}

private extension Optional<String> {
    var nonEmpty: String? { self.flatMap { $0.isEmpty ? nil : $0 } }
}
