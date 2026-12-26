import Foundation

/// How `RulebookSorter` authenticates without a `SessionTokenSource`: straight to Anthropic with an API key
/// (`bench sort`), or through the ackshually server (`Server/`) with a session token (bench exchanges its
/// developer token first); the server holds the API key and forwards the same request.
public enum Credential: Sendable, Equatable {
    case apiKey(String)
    case appToken(String)
}

/// An HTTP error in Anthropic's shape: every server route answers errors that way (and so does Anthropic).
public struct ClaudeAPIError: Error, CustomStringConvertible, Sendable {
    public let status: Int
    public let body: String
    /// Seconds from the `retry-after` header (Anthropic's rate limits, the server's per-minute limit; the
    /// server's daily cap sends none).
    public let retryAfter: TimeInterval?

    public init(status: Int, body: String, retryAfter: TimeInterval? = nil) {
        self.status = status
        self.body = body
        self.retryAfter = retryAfter
    }

    public var description: String { "HTTP \(status): \(body.prefix(500))" }

    /// `error.type` and `error.message` of Anthropic's error shape (`{"type":"error","error":{…}}`), which the
    /// server uses too. Nil when the body is something else (a proxy's HTML page, an empty body).
    public var errorType: String? { errorField("type") }
    public var message: String? { errorField("message") }

    /// The server's own name for the error (`wrong_code`, `signed_out`…), for the app to say in the user's language.
    public var code: String? { errorField("code") }
    /// A number that goes with `code` (`minutes` to wait).
    public func param(_ name: String) -> Int? { (errorObject?["params"] as? [String: Any])?[name] as? Int }

    private func errorField(_ key: String) -> String? { errorObject?[key] as? String }

    private var errorObject: [String: Any]? {
        let obj = try? JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: Any]
        return obj?["error"] as? [String: Any]
    }
}

/// Full-PDF, single-call provider: builds the request and streams it. The PDF block carries a cache
