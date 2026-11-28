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
        /// App Attest (a real device). `fallback`: during the rollout (#7), a bundled token exchanged instead
        /// when attestation fails, so a build never loses the ability to ask.
        case appAttest(fallback: String?)
        /// A developer token (`/v1/auth/dev`): the simulator, DEBUG builds, a token saved in Settings.
        case token(String)
    }

    enum Kind: String, Codable, Sendable {
        case server, demo

        var title: String {
            switch self {
            case .server: "ackshually server"
            case .demo: "Demo answers"
            }
        }

        /// Answer Details' "Answered by" row.
        func label(serverHost: String) -> String { self == .server ? "\(title) · \(serverHost)" : title }
    }

    /// App Attest where the device supports it (the bundled token as its fallback); elsewhere the bundled token,
    /// else a developer token override; otherwise none (Settings opens).
    static func resolve(attestSupported: Bool, bundledToken: String?, tokenOverride: String?, serverURL: URL) -> AnswerRoute? {
        let token = bundledToken.nonEmpty ?? tokenOverride.nonEmpty
        if attestSupported { return .server(proof: .appAttest(fallback: token), url: serverURL) }
        guard let token else { return nil }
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
        case .appAttest: "server \(url.absoluteString) (App Attest)"
        case .token: "server \(url.absoluteString) (developer token)"
        }
    }
}

private extension Optional<String> {
    var nonEmpty: String? { self.flatMap { $0.isEmpty ? nil : $0 } }
}
