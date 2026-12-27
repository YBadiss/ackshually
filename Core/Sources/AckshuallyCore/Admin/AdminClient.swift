import Foundation

/// Spend per subject (a person, mostly) and the daily caps, as the server's admin routes report them (`Server/src/admin.ts`,
/// decision 2026-12-05-admin-usage-and-caps). Only sessions the server marks `admin` may read them.
public struct AdminUsage: Codable, Equatable, Sendable {
    public struct Spend: Codable, Equatable, Sendable {
        public var usd: Double
        public var requests: Int
        public init(usd: Double, requests: Int) { self.usd = usd; self.requests = requests }
    }

    public struct Subject: Codable, Equatable, Sendable, Identifiable {
        /// `user:<id>`, `device:28321e727978` (from before accounts), `dev:yacine-mac`, `server:index`.
        public var subject: String
        public var label: String?
        /// The account's (nil: not an account).
        public var email: String?
        public var platform: String?
        /// ISO 8601, as the server sends them.
        public var firstSeen: String?
        public var lastSeen: String?
        public var revoked: Bool
        public var today: Spend
        /// The last 7 UTC days, today included.
        public var week: Spend
        /// nil: no per-subject cap (the server's own work).
        public var capUSD: Double?
        /// The cap is this subject's own, not the default.
        public var capOverride: Bool

        public var id: String { subject }
        public var name: String { label ?? email ?? subject }

        public init(subject: String, label: String? = nil, email: String? = nil, platform: String? = nil, firstSeen: String? = nil,
                    lastSeen: String? = nil, revoked: Bool = false, today: Spend, week: Spend, capUSD: Double?,
                    capOverride: Bool = false) {
            self.subject = subject
            self.label = label
            self.email = email
            self.platform = platform
            self.firstSeen = firstSeen
            self.lastSeen = lastSeen
            self.revoked = revoked
            self.today = today
            self.week = week
            self.capUSD = capUSD
            self.capOverride = capOverride
        }
    }

    public struct Cap: Codable, Equatable, Sendable {
        public var usd: Double
        /// Set from the app (else the env file's value).
        public var override: Bool
        /// The env file's value: what a reset goes back to.
        public var envUSD: Double
        public init(usd: Double, override: Bool = false, envUSD: Double) {
            self.usd = usd
            self.override = override
            self.envUSD = envUSD
        }
    }

    public struct Total: Codable, Equatable, Sendable {
        public var usd: Double
        public var override: Bool
        public var envUSD: Double
        public var todayUSD: Double
        public init(usd: Double, override: Bool = false, envUSD: Double, todayUSD: Double) {
            self.usd = usd
            self.override = override
            self.envUSD = envUSD
            self.todayUSD = todayUSD
        }
    }

    /// Today, UTC (`YYYY-MM-DD`).
    public var day: String
    public var total: Total
    /// Everyone without their own cap.
    public var defaultCap: Cap
    /// Developer tokens' cap (env only).
    public var devCapUSD: Double
    /// The highest cap the server accepts.
    public var maxCapUSD: Double
    public var subjects: [Subject]

    public init(day: String, total: Total, defaultCap: Cap, devCapUSD: Double, maxCapUSD: Double, subjects: [Subject]) {
        self.day = day
        self.total = total
        self.defaultCap = defaultCap
        self.devCapUSD = devCapUSD
        self.maxCapUSD = maxCapUSD
        self.subjects = subjects
    }
}

/// One change to the caps (`PUT /v1/admin/caps`). For each value: `.set` a number, `.reset` back to the env default,
/// or leave it out (`nil`).
public struct CapsChange: Equatable, Sendable {
    public enum Value<T: Equatable & Sendable>: Equatable, Sendable {
        case set(T)
        case reset
    }

    public struct SubjectChange: Equatable, Sendable {
        public var subject: String
        public var dailyCapUSD: Value<Double>?
        /// `.reset` (or an empty text) removes the label.
        public var label: Value<String>?
        public init(subject: String, dailyCapUSD: Value<Double>? = nil, label: Value<String>? = nil) {
            self.subject = subject
            self.dailyCapUSD = dailyCapUSD
            self.label = label
        }
    }

    public var defaultCapUSD: Value<Double>?
    public var totalCapUSD: Value<Double>?
    public var subjects: [SubjectChange]

    public init(defaultCapUSD: Value<Double>? = nil, totalCapUSD: Value<Double>? = nil, subjects: [SubjectChange] = []) {
        self.defaultCapUSD = defaultCapUSD
        self.totalCapUSD = totalCapUSD
        self.subjects = subjects
    }

    /// The request body: a number sets, null clears, a missing key leaves it.
    public var json: [String: Any] {
        func value<T>(_ v: Value<T>) -> Any {
            switch v {
            case .set(let x): x
            case .reset: NSNull()
            }
        }
        var body: [String: Any] = [:]
        if let defaultCapUSD { body["defaultCapUSD"] = value(defaultCapUSD) }
        if let totalCapUSD { body["totalCapUSD"] = value(totalCapUSD) }
        if !subjects.isEmpty {
            body["subjects"] = subjects.map { s -> [String: Any] in
                var o: [String: Any] = ["subject": s.subject]
                if let cap = s.dailyCapUSD { o["dailyCapUSD"] = value(cap) }
                if let label = s.label { o["label"] = value(label) }
                return o
            }
        }
        return body
    }
}

/// The server's admin routes: `GET /v1/admin/usage`, `PUT /v1/admin/caps` (which answers the new usage). A session
/// that isn't an admin's gets a 403 (`ClaudeAPIError`).
public struct AdminClient: Sendable {
    public var baseURL: URL
    public var auth: any SessionTokenSource
    let session: URLSession

    public init(baseURL: URL, auth: any SessionTokenSource, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.auth = auth
        self.session = session
    }

    public func usage() async throws -> AdminUsage {
        try await send(request("v1/admin/usage", method: "GET"))
    }

    public func update(_ change: CapsChange) async throws -> AdminUsage {
        var req = request("v1/admin/caps", method: "PUT")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONSerialization.data(withJSONObject: change.json)
        return try await send(req)
    }

    private func request(_ path: String, method: String) -> URLRequest {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = method
        req.timeoutInterval = 30
        return req
    }

    /// With the session token; a 401 invalidates it and the request goes once more with a new one.
    private func send(_ req: URLRequest) async throws -> AdminUsage {
        var req = req
        let token = try await auth.token()
        req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization")
        var (data, response) = try await session.data(for: req)
        if (response as? HTTPURLResponse)?.statusCode == 401 {
            await auth.invalidate(token)
            let fresh = try await auth.token()
            if fresh != token {
                req.setValue("Bearer \(fresh)", forHTTPHeaderField: "authorization")
                (data, response) = try await session.data(for: req)
            }
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard status == 200 else { throw ClaudeAPIError(status: status, body: String(decoding: data, as: UTF8.self)) }
        do {
            return try JSONDecoder().decode(AdminUsage.self, from: data)
        } catch {
            throw ClaudeAPIError(status: 0, body: "admin usage: unreadable reply")
        }
    }
}
