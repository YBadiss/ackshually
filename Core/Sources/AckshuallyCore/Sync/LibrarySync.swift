import Foundation

/// The library on this device: the list of games and each game's sessions.
public struct LibraryContent: Equatable, Sendable {
    public var games: [LibraryEntry]
    public var logs: [String: SessionLog]

    public init(games: [LibraryEntry] = [], logs: [String: SessionLog] = [:]) {
        self.games = games
        self.logs = logs
    }
}

/// Keeps a device's library the same as its account's (#141). Pure: the app fetches, sends and saves.
///
/// It holds the library as the server last had it. What differs on the device was changed here, and gets sent; what the
/// server says changed is merged in, field by field, and a change made here stays. So nothing has to note its changes,
/// being offline is just a longer wait, and sending twice is harmless.
///
/// The one thing noted is deleting a game (`delete`). A game that's merely missing here isn't deleted, it comes back from
/// the server, so a damaged file on a device never empties an account.
public struct LibrarySync: Codable, Equatable, Sendable {
    /// The account the device's library belongs to.
    public let account: String
    public private(set) var revision = 0
    private var games: [String: SyncedGame] = [:]
    private var sessions: [String: SyncedSession] = [:]
    private var turns: [String: SyncedTurn] = [:]
    /// Games deleted here that the server doesn't know about yet.
    private var deletions: Set<String> = []
    /// Books (fingerprints) known to be in the account.
    public var savedBooks: Set<String> = []
    /// Changes the server refused, as they were: not sent again until they change (or the app restarts).
    private var refused: [String: Data] = [:]

    private enum CodingKeys: CodingKey { case account, revision, games, sessions, turns, deletions, savedBooks }

    public init(account: String) { self.account = account }

    // MARK: Deleting

    public mutating func delete(_ gameIDs: some Sequence<String>) { deletions.formUnion(gameIDs) }

    // MARK: From the server

    /// What the server says changed (every page up to `more: false`), merged into the library as it is now.
    public mutating func receive(_ pages: [LibraryPage], into local: LibraryContent) -> LibraryContent {
        guard let last = pages.last else { return local }
        let mine = Mine(local)
        deletions.subtract(local.games.map(\.id))
        let newGames = Self.merge(pages.flatMap(\.games), into: &games, local: mine.games)
        let newSessions = Self.merge(pages.flatMap(\.sessions), into: &sessions, local: mine.sessions)
        let newTurns = Self.merge(pages.flatMap(\.turns), into: &turns, local: mine.turns)
        revision = last.revision
        // The server never had them, or has them deleted already.
        deletions = deletions.filter { games[$0]?.deleted == false }

        var changed = Set(newGames.keys).union(newSessions.values.map(\.game))
        changed.formUnion(newTurns.values.compactMap { (newSessions[$0.session] ?? mine.sessions[$0.session] ?? sessions[$0.session])?.game })
        // Missing here without having been deleted: back from the server.
        changed.formUnion(games.values.filter { !$0.deleted && mine.games[$0.id] == nil && !mine.local.contains($0.id) }.map(\.id))
        guard !changed.isEmpty else { return local }

        var out = local
        var sessionsOf: [String: [SyncedSession]] = [:]
        for s in sessions.values where changed.contains(s.game) && mine.sessions[s.id] == nil && newSessions[s.id] == nil { sessionsOf[s.game, default: []].append(s) }
        for s in mine.sessions.values where changed.contains(s.game) && newSessions[s.id] == nil { sessionsOf[s.game, default: []].append(s) }
        for s in newSessions.values { sessionsOf[s.game, default: []].append(s) }
        var turnsOf: [String: [SyncedTurn]] = [:]
        for t in turns.values where mine.turns[t.id] == nil && newTurns[t.id] == nil { turnsOf[t.session, default: []].append(t) }
        for t in mine.turns.values where newTurns[t.id] == nil { turnsOf[t.session, default: []].append(t) }
        for t in newTurns.values { turnsOf[t.session, default: []].append(t) }

        for id in changed {
            guard let game = newGames[id] ?? mine.games[id] ?? games[id], !game.deleted, !deletions.contains(id) else {
                out.games.removeAll { $0.id == id }
                out.logs[id] = nil
                continue
            }
            if let i = out.games.firstIndex(where: { $0.id == id }) {
                if newGames[id] != nil { out.games[i] = game.entry }
            } else {
                out.games.append(game.entry)
            }
            // What stays on the device (asked about a book without a fingerprint) keeps its place.
            var list = (local.logs[id]?.sessions ?? []).filter { mine.sessions[$0.id.uuidString.lowercased()] == nil }
            for s in sessionsOf[id] ?? [] where !s.deleted {
                let kept = local.logs[id]?.sessions.first { $0.id.uuidString.lowercased() == s.id }?.turns.filter { mine.turns[$0.id.uuidString.lowercased()] == nil } ?? []
                let synced = (turnsOf[s.id] ?? []).filter { !$0.deleted }.compactMap(\.turn)
                if let session = s.session(turns: (kept + synced).sorted { ($0.asked, $0.id.uuidString) < ($1.asked, $1.id.uuidString) }) { list.append(session) }
            }
            out.logs[id] = list.isEmpty ? nil : SessionLog(gameID: id, sessions: list)
        }
        return out
    }

    /// `server`'s items become what the server has; returns what each is on this device from now on.
    private static func merge<T: SyncedItem>(_ server: [T], into known: inout [String: T], local: [String: T]) -> [String: T] {
        var out: [String: T] = [:]
        for s in server {
            let base = known[s.id]
            known[s.id] = s
            guard let mine = out[s.id] ?? local[s.id] else { out[s.id] = s; continue }
            // Never sent from here, as far as this device knows (the reply was lost): what's here is the latest.
            var merged = (try? SyncFields.merge(local: mine, base: base ?? s, server: s)) ?? s
            if var game = merged as? SyncedGame, let server = s as? SyncedGame {
                game.lastOpened = max(game.lastOpened, server.lastOpened)
                merged = game as! T
            }
            out[s.id] = merged
        }
        // Nothing to do for what's already so.
        return out.filter { local[$0.key] != $0.value }
    }

    // MARK: To the server

    /// What the server doesn't have yet, a request's worth at a time.
    public func pending(_ local: LibraryContent) -> [LibraryChanges] {
        let mine = Mine(local)
        var changes: [LibraryChanges.Change] = []
        func add<T: SyncedItem>(_ items: some Sequence<T>, _ known: [String: T]) {
            for item in items {
                let base = known[item.id]
                guard base != item, let now = try? SyncFields.of(item) else { continue }
                var fields = now
                if let base, let before = try? SyncFields.of(base) {
                    fields = SyncFields.changes(from: before, to: now)
                    fields["id"] = item.id as NSString
                }
                guard let bytes = try? JSONSerialization.data(withJSONObject: fields, options: .sortedKeys), refused[item.id] != bytes else { continue }
                changes.append(.init(item: item, fields: fields, bytes: bytes.count))
            }
        }
        add(mine.games.values.sorted { $0.id < $1.id }, games)
        add(games.values.filter { deletions.contains($0.id) && !$0.deleted && mine.games[$0.id] == nil }.map { g in
            var g = g
            g.deleted = true
            return g
        }, games)
        // A game's sessions together: ending one and resuming another go in the same request.
        add(mine.sessions.values.sorted { ($0.game, $0.started, $0.id) < ($1.game, $1.started, $1.id) }, sessions)
        add(mine.turns.values.sorted { ($0.asked, $0.id) < ($1.asked, $1.id) }, turns)

        var out: [LibraryChanges] = []
        var batch: [LibraryChanges.Change] = []
        func flush() {
            if !batch.isEmpty, let c = try? LibraryChanges(batch) { out.append(c) }
            batch = []
        }
        for c in changes {
            if batch.count == Self.maxItems || (!batch.isEmpty && batch.reduce(c.bytes) { $0 + $1.bytes } > Self.maxBytes) { flush() }
            batch.append(c)
        }
        flush()
        return out
    }

    /// The server takes 500 items and 8 MB.
    static let maxItems = 400
    static let maxBytes = 4 * 1024 * 1024

    /// The server has them now, but for those it refused.
    public mutating func sent(_ changes: LibraryChanges, _ reply: LibraryChanges.Reply) {
        let no = Set(reply.rejected.compactMap { $0.id?.lowercased() })
        func keep<T: SyncedItem>(_ items: [T], _ known: inout [String: T]) {
            for item in items {
                if no.contains(item.id) {
                    guard let now = try? SyncFields.of(item) else { continue }
                    var fields = now
                    if let base = known[item.id], let before = try? SyncFields.of(base) {
                        fields = SyncFields.changes(from: before, to: now)
                        fields["id"] = item.id as NSString
                    }
                    refused[item.id] = try? JSONSerialization.data(withJSONObject: fields, options: .sortedKeys)
                } else {
                    known[item.id] = item
                    refused[item.id] = nil
                }
            }
        }
        keep(changes.games, &games)
        keep(changes.sessions, &sessions)
        keep(changes.turns, &turns)
        deletions = deletions.filter { games[$0]?.deleted == false }
    }

    // MARK: This device

    /// The part of the library that syncs, by id.
    private struct Mine {
        var games: [String: SyncedGame] = [:]
        var sessions: [String: SyncedSession] = [:]
        var turns: [String: SyncedTurn] = [:]
        /// Games here that stay on the device.
        var local: Set<String> = []

        init(_ c: LibraryContent) {
            for g in c.games {
                guard let game = SyncedGame(g) else { local.insert(g.id); continue }
                games[g.id] = game
                for s in c.logs[g.id]?.sessions ?? [] {
                    guard let session = SyncedSession(s, game: g.id) else { continue }
                    sessions[session.id] = session
                    for t in s.turns { if let turn = SyncedTurn(t, session: session.id) { turns[turn.id] = turn } }
                }
            }
        }
    }

    // MARK: File

    public func data() throws -> Data { try SyncFields.encoder().encode(self) }

    public init(data: Data) throws { self = try SyncFields.decoder().decode(LibrarySync.self, from: data) }
}
