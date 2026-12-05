import Foundation
import CryptoKit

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

    /// What App Attest signs over: SHA256 of the challenge's UTF-8 bytes (the server computes the same).
    public static func clientDataHash(_ challenge: String) -> Data { Data(SHA256.hash(data: Data(challenge.utf8))) }

    /// A one-time challenge (5 minutes) for an attestation or an assertion.
    public func challenge() async throws -> String {
        let obj = try await post("v1/auth/challenge", [:])
        guard let c = obj["challenge"] as? String else { throw ClaudeAPIError(status: 0, body: "challenge: unreadable reply") }
        return c
    }

    /// App Attest: `attestation` the first time a key is used, `assertion` afterwards (base64 in the body).
    public func apple(keyID: String, challenge: String, attestation: Data? = nil, assertion: Data? = nil) async throws -> Session {
        var body: [String: String] = ["platform": platform.rawValue, "keyID": keyID, "challenge": challenge]
        if let attestation { body["attestation"] = attestation.base64EncodedString() }
        if let assertion { body["assertion"] = assertion.base64EncodedString() }
        return try Self.session(try await post("v1/auth/apple", body))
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

    private func post(_ path: String, _ body: [String: String]) async throws -> [String: Any] {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = "POST"
        req.timeoutInterval = 30
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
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
