import Foundation

/// Someone's account on the server (#141): an email, signed in to with a code.
public struct Account: Codable, Sendable, Equatable {
    public var id: String
    public var email: String
    public var name: String?

    public init(id: String, email: String, name: String? = nil) {
        self.id = id
        self.email = email
        self.name = name
    }
}

/// What a device keeps of a sign-in. The refresh token lasts a year from its last use and gets the short sessions.
public struct SignedIn: Codable, Sendable, Equatable {
    public var account: Account
    public var refreshToken: String

    public init(account: Account, refreshToken: String) {
        self.account = account
        self.refreshToken = refreshToken
    }
}

/// Signing in with an email code, and the account (`Server/src/account-routes.ts`). Errors carry a `code`:
/// `invalid_email`, `too_many_codes`, `email_unavailable`, `wrong_code`, `pass_gone`, `signed_out`.
extension AuthClient {
    /// Asks for a code by email. Answers the request the code goes with, the same whether or not the email has an account.
    public func requestCode(email: String, language: String?) async throws -> String {
        var body = ["email": email]
        body["language"] = language
        let obj = try await post("v1/auth/email", body)
        guard let request = obj["request"] as? String else { throw ClaudeAPIError(status: 0, body: "sign-in: unreadable reply") }
        return request
    }

    public func signIn(request: String, code: String) async throws -> SignedIn {
        try Self.signedIn(try await post("v1/auth/email/verify", ["request": request, "code": code, "platform": platform.rawValue]))
    }

    /// With the pass from the website's Open ackshually button: it works once, for a few minutes.
    public func signIn(pass: String) async throws -> SignedIn {
        try Self.signedIn(try await post("v1/auth/app", ["pass": pass, "platform": platform.rawValue]))
    }

    private static func signedIn(_ obj: [String: Any]) throws -> SignedIn {
        guard let refreshToken = obj["refreshToken"] as? String, let a = obj["account"] as? [String: Any],
              let id = a["id"] as? String, let email = a["email"] as? String else {
            throw ClaudeAPIError(status: 0, body: "sign-in: unreadable reply")
        }
        return SignedIn(account: Account(id: id, email: email, name: a["name"] as? String), refreshToken: refreshToken)
    }

    /// A session for a signed-in device; `signed_out` when its sign-in is over.
    public func refresh(_ refreshToken: String) async throws -> Session {
        try Self.session(try await post("v1/auth/refresh", ["refreshToken": refreshToken]))
    }

    /// Ends this device's sign-in, or all of the account's.
    public func signOut(_ refreshToken: String, everywhere: Bool) async throws {
        _ = try await post("v1/auth/signout", ["refreshToken": refreshToken, "everywhere": everywhere])
    }

    /// Erases the account and its library.
    public func deleteAccount(session: Session) async throws {
        _ = try await call("DELETE", "v1/account", token: session.token)
    }
}
