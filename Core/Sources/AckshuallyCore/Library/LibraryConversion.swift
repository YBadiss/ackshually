import Foundation

/// The one-time change of names in a library from before accounts (#141): games were known by a file name and books by
/// the name they were picked with, which two devices can both have. Games get a random id, books their fingerprint
/// (`BookFile`). Pure: which name becomes which, and the index and sessions with the new ones; the app moves the files.
public struct LibraryConversion: Codable, Equatable, Sendable {
    /// Old game id → new one.
    public private(set) var games: [String: String] = [:]
    /// Old file name → new one.
    public private(set) var books: [String: String] = [:]

    public init() {}

    /// A game's id as it should be.
    public static func newGameID() -> String { UUID().uuidString.lowercased() }

    /// The games still to convert. A game with one of the `local` files (the sample) stays as it is.
    public static func pending(in index: LibraryIndex, local: Set<String>) -> [LibraryEntry] {
        index.entries.filter { g in
            !g.books.contains { local.contains($0.fileName) }
                && (UUID(uuidString: g.id) == nil || g.books.contains { BookFile.fingerprint(of: $0.fileName) == nil })
        }
    }

    /// Adds what `entries` need; names chosen before (an interrupted conversion) stay.
    public mutating func plan(_ entries: [LibraryEntry], fingerprint: (String) throws -> String) rethrows {
        for g in entries {
            if UUID(uuidString: g.id) == nil, games[g.id] == nil { games[g.id] = Self.newGameID() }
            for b in g.books where BookFile.fingerprint(of: b.fileName) == nil && books[b.fileName] == nil {
                books[b.fileName] = BookFile.name(fingerprint: try fingerprint(b.fileName))
            }
        }
    }

    public func convert(_ index: LibraryIndex, only ids: Set<String>) -> LibraryIndex {
        LibraryIndex(entries: index.entries.map { ids.contains($0.id) ? convert($0) : $0 })
    }

    private func convert(_ game: LibraryEntry) -> LibraryEntry {
        var g = game
        g.id = games[g.id] ?? g.id
        g.books = merged(g.books.map { b in
            var b = b
            b.fileName = books[b.fileName] ?? b.fileName
            return b
        })
        return g
    }

    /// `game`: as it was before.
    public func convert(_ log: SessionLog, of game: LibraryEntry) -> SessionLog {
        // Only this game's own books: another game's file may have taken the name of one it no longer has.
        let own = Set(game.books.map(\.fileName))
        func name(_ f: String) -> String {
            if own.contains(f) { return books[f] ?? f }
            return BookFile.fingerprint(of: f) == nil ? BookFile.nameOfRemoved(f) : f
        }
        let sessions = log.sessions.map { s in
            var s = s
            s.books = merged(s.books.map { b in
                var b = b
                b.fileName = name(b.fileName)
                return b
            })
            for i in s.turns.indices { s.turns[i].books = s.turns[i].books.map(name) }
            return s
        }
        return SessionLog(gameID: games[log.gameID] ?? log.gameID, sessions: sessions)
    }

    /// The same PDF twice in one game is one book: the first, core or in play if either was.
    private func merged(_ books: [LibraryBook]) -> [LibraryBook] {
        var out: [LibraryBook] = []
        for b in books {
            guard let i = out.firstIndex(where: { $0.fileName == b.fileName }) else { out.append(b); continue }
            out[i].ticked = out[i].inPlay || b.inPlay
            if b.role == .core { out[i].role = .core }
        }
        return out
    }
}
