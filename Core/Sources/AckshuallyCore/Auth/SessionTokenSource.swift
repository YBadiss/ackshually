import Foundation

/// Where a client gets the session token every server route takes (`Server/README.md` › How a client
/// authenticates). Callers ask for a token before each request and, when the server answers 401, call
/// `invalidate` and retry once: the next `token()` exchanges the proof again.
public protocol SessionTokenSource: Sendable {
    /// A live session token: the cached one, or a fresh exchange.
    func token() async throws -> String
    /// The server refused `token` (401): forget it.
    func invalidate(_ token: String) async
}

/// A fixed bearer token, never refreshed (tests; builds from before session tokens).
public struct StaticToken: SessionTokenSource {
    public let value: String
    public init(_ value: String) { self.value = value }
    public func token() async throws -> String { value }
    public func invalidate(_ token: String) async {}
}

/// A session from an exchange endpoint.
public struct Session: Sendable, Equatable {
    public var token: String
    public var expiresAt: Date
    /// `device:…` (App Attest), `dev:…` (a developer token).
    public var subject: String
    /// The server lists the subject in `DEVELOPER_SUBJECTS`: the app shows its developer settings. Grants
    /// nothing on the server; false when the server doesn't say.
    public var developer: Bool
    /// The server lists the subject in `ADMIN_SUBJECTS`: it may read spend and set the daily caps
    /// (`/v1/admin/*`, `AdminClient`); false when the server doesn't say.
    public var admin: Bool

    public init(token: String, expiresAt: Date, subject: String, developer: Bool = false, admin: Bool = false) {
        self.token = token
        self.expiresAt = expiresAt
        self.subject = subject
        self.developer = developer
        self.admin = admin
    }
}

/// Caches the session an exchange gives, exchanges again a minute before it expires or after a 401, and
/// shares one exchange between concurrent callers.
public actor SessionAuthenticator: SessionTokenSource {
    public typealias Exchange = @Sendable () async throws -> Session

    private let exchange: Exchange
    private let now: @Sendable () -> Date
    private var current: Session?
    private var pending: Task<Session, Error>?
    /// Exchanges so far (Settings, tests).
    public private(set) var exchanges = 0

    public init(now: @escaping @Sendable () -> Date = Date.init, exchange: @escaping Exchange) {
        self.exchange = exchange
        self.now = now
    }

    public var session: Session? { current }

    public func token() async throws -> String {
        if let s = current, s.expiresAt.timeIntervalSince(now()) > 60 { return s.token }
        if let pending { return try await pending.value.token }
        let task = Task { try await exchange() }
        pending = task
        exchanges += 1
        defer { pending = nil }
        let s = try await task.value
        current = s
        return s.token
    }

    public func invalidate(_ token: String) async {
        if current?.token == token { current = nil }
    }
}
