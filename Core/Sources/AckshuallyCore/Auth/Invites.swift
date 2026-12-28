import Foundation

/// The invitation links someone made (`Server/src/account-routes.ts`, `/v1/invite-links`): each lets one person in.
public struct InviteLinks: Decodable, Sendable, Equatable {
    public struct Link: Decodable, Sendable, Equatable, Identifiable {
        public var id: String
        public var url: URL
        public var created: Date
        /// It stops working then, if nobody used it.
        public var expires: Date
        public var joined: Bool
        /// Who joined with it; nil when nobody did, or when they deleted their account.
        public var email: String?

        public init(id: String, url: URL, created: Date, expires: Date, joined: Bool = false, email: String? = nil) {
            self.id = id
            self.url = url
            self.created = created
            self.expires = expires
            self.joined = joined
            self.email = email
        }
    }

    /// Latest first.
    public var links: [Link]
    /// How many more they can make; nil: no limit (an admin).
    public var left: Int?
    /// The id of the one just made.
    public var made: String?

    public init(links: [Link], left: Int?, made: String? = nil) {
        self.links = links
        self.left = left
        self.made = made
    }
}

/// The routes, each answering the list after it. Errors carry a `code`: `invites_closed`, `no_invites_left`, `invite_gone`.
public struct InviteServer: Sendable {
    let server: RulebookServer

    public init(_ server: RulebookServer) { self.server = server }

    public func list() async throws -> InviteLinks { try await send("GET", "v1/invite-links") }
    public func make() async throws -> InviteLinks { try await send("POST", "v1/invite-links") }
    /// Only a link nobody used.
    public func cancel(_ id: String) async throws -> InviteLinks { try await send("DELETE", "v1/invite-links/\(id)") }

    private func send(_ method: String, _ path: String) async throws -> InviteLinks {
        let (data, response) = try await server.authorized(server.request(path, method: method)) { try await server.session.data(for: $0) }
        try RulebookServer.check(data, response)
        return try SyncFields.decoder().decode(InviteLinks.self, from: data)
    }
}
