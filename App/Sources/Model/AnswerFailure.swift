import Foundation
import AckshuallyCore

/// A failed answer as the user sees it: what happened, and whether Settings is where to fix it.
struct AnswerFailure: Equatable {
    var message: String
    var opensSettings = false

    /// Maps provider errors to messages. The server answers in Anthropic's error shape; its 429s are the
    /// per-minute limit (with `retry-after`) or the daily cap (without).
    init(_ error: Error, route: AnswerRoute.Kind) {
        if let e = error as? ClaudeAPIError {
            self = Self.api(e, route: route)
        } else if let u = error as? URLError {
            self = Self.network(u, route: route)
        } else {
            message = error.localizedDescription
        }
    }

    init(message: String, opensSettings: Bool = false) {
        self.message = message
        self.opensSettings = opensSettings
    }

    private static func api(_ e: ClaudeAPIError, route: AnswerRoute.Kind) -> AnswerFailure {
        let server = route == .server
        switch e.status {
        case 401, 403:
            return .init(message: String(localized: "The server didn't accept your access token. It may be mistyped or revoked: check it in Settings.", comment: "Answer error"), opensSettings: true)
        case 429:
            if server, e.retryAfter == nil {
                return .init(message: String(localized: "Out of questions for today. Back tomorrow!", comment: "Answer error: the server's daily cap"))
            }
            return .init(message: wait(e.retryAfter))
        case 503 where e.code == "still_reading":
            return .init(message: String(localized: "I'm still reading this one. Try again in a minute.", comment: "Answer error: the server hasn't read the whole rulebook yet"))
        case 529, 503:
            return .init(message: String(localized: "Busy night! Try again in a moment.", comment: "Answer error"))
        case 502 where server:
            return .init(message: String(localized: "No answer came back. Try again in a moment.", comment: "Answer error"))
        case 413:
            return .init(message: String(localized: "This rulebook is too large to send.", comment: "Answer error"))
        case 422 where server:
            return .init(message: String(localized: "The server couldn't read this rulebook PDF.", comment: "Answer error"))
        default:
            if let m = e.message { return .init(message: String(localized: "Something went wrong (HTTP \(e.status)): \(m)", comment: "Answer error: the HTTP status, then the server's message")) }
            return .init(message: e.status == 0 ? e.body : String(localized: "Something went wrong (HTTP \(e.status)).", comment: "Answer error: the HTTP status"))
        }
    }

    private static func wait(_ seconds: TimeInterval?) -> String {
        guard let s = seconds, s > 0 else {
            return String(localized: "One at a time! Try again in a moment.", comment: "Answer error: the server's per-minute limit")
        }
        if s <= 60 {
            return String(localized: "One at a time! Try again in \(Int(s.rounded(.up))) seconds.", comment: "Answer error: the per-minute limit; seconds to wait")
        }
        return String(localized: "One at a time! Try again in \(Int((s / 60).rounded(.up))) minutes.", comment: "Answer error: the per-minute limit; minutes to wait")
    }

    private static func network(_ u: URLError, route: AnswerRoute.Kind) -> AnswerFailure {
        if u.code == .notConnectedToInternet { return .init(message: String(localized: "No internet connection.", comment: "Answer error")) }
        if route == .server, [.cannotFindHost, .cannotConnectToHost, .timedOut].contains(u.code) {
            return .init(message: String(localized: "Can't reach ackshually. Try again in a moment.", comment: "Answer error"))
        }
        return .init(message: u.localizedDescription)
    }
}
