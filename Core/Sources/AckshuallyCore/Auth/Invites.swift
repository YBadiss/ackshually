import Foundation

/// The people someone invited (`Server/src/account-routes.ts`, `/v1/invites`).
public struct Invites: Decodable, Sendable, Equatable {
    public struct Invite: Decodable, Sendable, Equatable, Identifiable {
        public var email: String
        /// They signed in at least once.
        public var joined: Bool
        public var id: String { email }

        public init(email: String, joined: Bool) {
            self.email = email
            self.joined = joined
        }
    }

    /// Latest first.
    public var invites: [Invite]
    /// How many more they can send; nil: no limit (an admin).
    public var left: Int?

    public init(invites: [Invite], left: Int?) {
        self.invites = invites
        self.left = left
    }
}

/// The routes. Errors carry a `code`: `invites_closed`, `no_invites_left`, `too_many_invites`, `email_taken`,
/// `invalid_email`, `email_unavailable`.
public struct InviteServer: Sendable {
    let server: RulebookServer

    public init(_ server: RulebookServer) { self.server = server }

    public func list() async throws -> Invites { try await send(server.request("v1/invites", method: "GET")) }

    /// Emails an invite; the same address again sends the email once more. Answers the list after it.
    public func invite(_ email: String, language: String?) async throws -> Invites {
        var req = server.request("v1/invites", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        var body = ["email": email]
        body["language"] = language
        req.httpBody = try JSONEncoder().encode(body)
        return try await send(req)
    }

    private func send(_ req: URLRequest) async throws -> Invites {
        let (data, response) = try await server.authorized(req) { try await server.session.data(for: $0) }
        try RulebookServer.check(data, response)
        return try JSONDecoder().decode(Invites.self, from: data)
    }
}
