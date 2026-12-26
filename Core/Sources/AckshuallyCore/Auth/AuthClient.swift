import Foundation

/// The server's exchange endpoints (`/v1/auth/*`): each turns one kind of proof into a `Session`. Errors come
/// in Anthropic's shape, as `ClaudeAPIError`, like every server route.
public struct AuthClient: Sendable {
    /// What the client says it is (the server logs it). The only native frontend is iOS; macOS runs the
    /// evals and tools, which use developer tokens.
    public enum Platform: String, Sendable {
        case ios, dev

        public static var current: Platform {
            #if os(iOS)
            .ios
            #else
            .dev
            #endif
        }
    }

    public var baseURL: URL
    public var platform: Platform
    private let session: URLSession

    public init(baseURL: URL, platform: Platform = .current, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.platform = platform
        self.session = session
    }

    /// A developer app token (DEBUG builds, the simulator, local tools).
    public func dev(token: String) async throws -> Session {
        try Self.session(try await post("v1/auth/dev", ["platform": platform.rawValue, "token": token]))
    }

    static func session(_ obj: [String: Any]) throws -> Session {
        guard let token = obj["token"] as? String, let subject = obj["subject"] as? String,
              let expiresIn = obj["expiresIn"] as? Double else {
            throw ClaudeAPIError(status: 0, body: "session: unreadable reply")
        }
        return Session(token: token, expiresAt: Date().addingTimeInterval(expiresIn), subject: subject,
                       developer: obj["developer"] as? Bool ?? false, admin: obj["admin"] as? Bool ?? false)
    }

    func post(_ path: String, _ body: [String: Any]) async throws -> [String: Any] {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        return try await send(req, path)
    }

    /// A route that takes a session token.
    func call(_ method: String, _ path: String, token: String) async throws -> [String: Any] {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = method
        req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization")
        return try await send(req, path)
    }

    private func send(_ request: URLRequest, _ path: String) async throws -> [String: Any] {
        var req = request
        req.timeoutInterval = 30
        let (data, response) = try await session.data(for: req)
        let http = response as? HTTPURLResponse
        let status = http?.statusCode ?? 0
        guard status == 200 else {
            throw ClaudeAPIError(status: status, body: String(decoding: data, as: UTF8.self),
                                 retryAfter: http?.value(forHTTPHeaderField: "retry-after").flatMap(TimeInterval.init))
        }
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw ClaudeAPIError(status: 0, body: "\(path): unreadable reply")
        }
        return obj
    }
}
