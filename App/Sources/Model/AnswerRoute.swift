import Foundation
import AckshuallyCore

/// Where a question goes: the answer engine on the ackshually server, with an access token (the server holds the
/// Anthropic key, joins the books, asks Claude and places the highlights). The credential never appears in
/// `description`, so a route can be logged.
enum AnswerRoute: Equatable, Sendable, CustomStringConvertible {
    case server(token: String, url: URL)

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

    /// Precedence: the bundled token, else a developer token override; otherwise none (Settings opens).
    static func resolve(bundledToken: String?, tokenOverride: String?, serverURL: URL) -> AnswerRoute? {
        guard let t = bundledToken.nonEmpty ?? tokenOverride.nonEmpty else { return nil }
        return .server(token: t, url: serverURL)
    }

    var kind: Kind { .server }

    /// The server's answer engine (`ServerEngineProvider`).
    func provider(model: String) -> any AnswerProvider {
        switch self {
        case .server(let token, let url):
            ServerEngineProvider(config: .init(baseURL: url, token: token, model: model))
        }
    }

    var description: String {
        switch self {
        case .server(_, let url): "server \(url.absoluteString)"
        }
    }
}

private extension Optional<String> {
    var nonEmpty: String? { self.flatMap { $0.isEmpty ? nil : $0 } }
}
