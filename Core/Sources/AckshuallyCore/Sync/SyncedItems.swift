import Foundation

// The library as the server keeps it (`Server/src/library.ts`): one type per table, with its names on the wire. Dates are
// whole seconds, as the library's files are, so an item compares equal after a trip to the server or to disk.

protocol SyncedItem: Codable, Equatable, Sendable {
    var id: String { get }
    var deleted: Bool { get set }
}

struct SyncedBook: Codable, Equatable, Sendable {
    var id: String
    var title: String
    var role: BookRole
    var ticked: Bool
    var language: String?

    /// nil for a file without a fingerprint name (the sample): it never leaves the device.
    init?(_ b: LibraryBook) {
        guard let id = BookFile.fingerprint(of: b.fileName) else { return nil }
        self.id = id
        title = String(b.title.prefix(300))
        role = b.role
        ticked = b.ticked
        language = b.language
    }

    var libraryBook: LibraryBook {
        LibraryBook(fileName: BookFile.name(fingerprint: id), title: title, role: role, ticked: ticked, language: language)
    }

    static func all(_ books: [LibraryBook]) -> [SyncedBook]? {
        let synced = books.compactMap(SyncedBook.init)
        return synced.count == books.count && !synced.isEmpty ? synced : nil
    }
}

struct SyncedGame: SyncedItem {
    var id: String
    var title: String
    var added: Date
    var lastOpened: Date
    var playLanguage: String?
    var books: [SyncedBook]
    var deleted = false

    /// nil for a game that stays on the device (the sample).
    init?(_ g: LibraryEntry) {
        guard UUID(uuidString: g.id) != nil, g.id == g.id.lowercased(), let books = SyncedBook.all(g.books) else { return nil }
        id = g.id
        title = String(g.title.prefix(300))
        added = g.added.wholeSeconds
        lastOpened = g.lastOpened.wholeSeconds
        playLanguage = g.playLanguage
        self.books = books
    }

    var entry: LibraryEntry {
        LibraryEntry(id: id, title: title, added: added, lastOpened: lastOpened, books: books.map(\.libraryBook), playLanguage: playLanguage)
    }
}

struct SyncedSession: SyncedItem {
    var id: String
    var game: String
    var started: Date
    var ended: Date?
    var language: String?
    var books: [SyncedBook]
    var deleted = false

    init?(_ s: GameSession, game: String) {
        guard let books = SyncedBook.all(s.books) else { return nil }
        id = s.id.uuidString.lowercased()
        self.game = game
        started = s.started.wholeSeconds
        ended = s.ended?.wholeSeconds
        language = s.language
        self.books = books
    }

    func session(turns: [SessionTurn]) -> GameSession? {
        UUID(uuidString: id).map {
            GameSession(id: $0, started: started, ended: ended, books: books.map(\.libraryBook), turns: turns, language: language)
        }
    }
}

struct SyncedTurn: SyncedItem {
    var id: String
    var session: String
    var asked: Date
    var question: String
    var photos: [String]?
    var answer: Answer
    var rawText: String
    var books: [String]
    var rating: Bool?
    var model: String?
    var usage: TokenUsage?
    var deleted = false

    init?(_ t: SessionTurn, session: String) {
        let books = t.books.compactMap(BookFile.fingerprint(of:))
        guard books.count == t.books.count, !books.isEmpty else { return nil }
        id = t.id.uuidString.lowercased()
        self.session = session
        asked = t.asked.wholeSeconds
        question = t.question
        photos = t.photos
        answer = t.answer
        rawText = t.rawAssistantText
        self.books = books
        rating = t.rating
        model = t.model
        usage = t.usage
    }

    var turn: SessionTurn? {
        UUID(uuidString: id).map {
            SessionTurn(id: $0, asked: asked, question: question, photos: photos, answer: answer, rawAssistantText: rawText,
                        books: books.map(BookFile.name(fingerprint:)), rating: rating, model: model, usage: usage)
        }
    }
}

extension Date {
    var wholeSeconds: Date { Date(timeIntervalSince1970: timeIntervalSince1970.rounded(.down)) }
}

// MARK: Fields

/// Items as fields by name, for patches and merges.
enum SyncFields {
    typealias Fields = [String: NSObject]

    static func encoder() -> JSONEncoder {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        return e
    }

    /// The server's dates have milliseconds when another client sent some.
    static func decoder() -> JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .custom { decoder in
            let s = try decoder.singleValueContainer().decode(String.self)
            if let d = try? Date(s, strategy: .iso8601) { return d.wholeSeconds }
            if let d = try? Date(s, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) { return d.wholeSeconds }
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "not a date: \(s)"))
        }
        return d
    }

    static func of(_ item: some SyncedItem) throws -> Fields {
        try JSONSerialization.jsonObject(with: encoder().encode(item)) as? Fields ?? [:]
    }

    /// What changed from `base` to `item`; a field that's gone is null.
    static func changes(from base: Fields, to item: Fields) -> Fields {
        var out = item.filter { base[$0.key] != $0.value }
        for k in base.keys where item[k] == nil { out[k] = NSNull() }
        return out
    }

    /// `server` with what changed on this device since `base`: for each field, a change made here stays.
    static func merge<T: SyncedItem>(local: T, base: T, server: T) throws -> T {
        if local == base { return server }
        if base == server { return local }
        var fields = try of(server)
        for (k, v) in changes(from: try of(base), to: try of(local)) { fields[k] = v is NSNull ? nil : v }
        return try decoder().decode(T.self, from: JSONSerialization.data(withJSONObject: fields))
    }
}
