import Foundation

/// A page of what changed on the server (`GET /v1/library/changes`). An item this version can't read is left out, so one
/// never blocks the others.
public struct LibraryPage: Decodable, Sendable {
    var games: [SyncedGame]
    var sessions: [SyncedSession]
    var turns: [SyncedTurn]
    public var revision: Int
    /// Ask again from `revision`.
    public var more: Bool

    enum CodingKeys: CodingKey { case games, sessions, turns, revision, more }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        func items<T: SyncedItem>(_ key: CodingKeys) throws -> [T] { try c.decode([Readable<T>].self, forKey: key).compactMap(\.item) }
        games = try items(.games)
        sessions = try items(.sessions)
        turns = try items(.turns)
        revision = try c.decode(Int.self, forKey: .revision)
        more = try c.decode(Bool.self, forKey: .more)
    }

    private struct Readable<T: Decodable>: Decodable {
        var item: T?
        init(from decoder: Decoder) throws { item = try? T(from: decoder) }
    }
}

/// Changes to send (`POST /v1/library/changes`), and what the items are once the server has them.
public struct LibraryChanges: Sendable {
    var games: [SyncedGame] = []
    var sessions: [SyncedSession] = []
    var turns: [SyncedTurn] = []
    /// The request.
    public private(set) var body = Data(#"{"games":[],"sessions":[],"turns":[]}"#.utf8)

    init(_ items: [Change]) throws {
        var wire: [String: [SyncFields.Fields]] = ["games": [], "sessions": [], "turns": []]
        for i in items {
            switch i.item {
            case let g as SyncedGame: games.append(g); wire["games"]!.append(i.fields)
            case let s as SyncedSession: sessions.append(s); wire["sessions"]!.append(i.fields)
            case let t as SyncedTurn: turns.append(t); wire["turns"]!.append(i.fields)
            default: break
            }
        }
        body = try JSONSerialization.data(withJSONObject: wire)
    }

    struct Change {
        var item: any SyncedItem
        var fields: SyncFields.Fields
        var bytes: Int
    }

    /// The reply: the items the server refused.
    public struct Reply: Decodable, Sendable {
        public struct Rejected: Decodable, Sendable {
            public var kind: String
            public var id: String?
            public var message: String
        }
        public var rejected: [Rejected]
    }
}

/// The library's routes.
public struct LibraryServer: Sendable {
    let server: RulebookServer

    public init(_ server: RulebookServer) { self.server = server }

    /// `games`: how many games this device has. The first time an account is read, the server gives it Chess
    /// (`StarterGame`) when neither has any.
    public func changes(since revision: Int, games: Int) async throws -> LibraryPage {
        var req = server.request("v1/library/changes", method: "GET")
        req.url = req.url?.appending(queryItems: [URLQueryItem(name: "since", value: String(revision)), URLQueryItem(name: "games", value: String(games))])
        return try SyncFields.decoder().decode(LibraryPage.self, from: try await send(req))
    }

    public func send(_ changes: LibraryChanges) async throws -> LibraryChanges.Reply {
        var req = server.request("v1/library/changes", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = changes.body
        return try JSONDecoder().decode(LibraryChanges.Reply.self, from: try await send(req))
    }

    private func send(_ req: URLRequest) async throws -> Data {
        let (data, response) = try await server.authorized(req) { try await server.session.data(for: $0) }
        try RulebookServer.check(data, response)
        return data
    }
}
