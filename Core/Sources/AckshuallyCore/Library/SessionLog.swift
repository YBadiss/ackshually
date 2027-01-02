import Foundation

/// One question of a session and what came back (S12): the full answer (verdict, steps with their evidence pages,
/// branches, assumptions), the raw model text replayed as conversation context, the books it was asked with, and
/// its rating. Follow-ups are just later turns of the same session.
public struct SessionTurn: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var asked: Date
    public var question: String
    /// Its photos' ids (`QuestionPhoto`); nil: none.
    public var photos: [String]?
    public var answer: Answer
    public var rawAssistantText: String
    /// The rulebook files of the document it was asked about, in order. Its evidence pages are pages of that document,
    /// so only turns asked with the same files can be replayed as context.
    public var books: [String]
    /// 👍 (true) / 👎 (false), nil when unrated.
    public var rating: Bool?
    public var model: String?
    public var usage: TokenUsage?

    public init(id: UUID = UUID(), asked: Date = .now, question: String, photos: [String]? = nil, answer: Answer, rawAssistantText: String,
                books: [String], rating: Bool? = nil, model: String? = nil, usage: TokenUsage? = nil) {
        self.id = id
        self.asked = asked
        self.question = question
        self.photos = photos
        self.answer = answer
        self.rawAssistantText = rawAssistantText
        self.books = books
        self.rating = rating
        self.model = model
        self.usage = usage
    }

    /// What the provider replays for a follow-up.
    public var conversationTurn: Turn { Turn(question: question, photos: photos, answer: answer, rawAssistantText: rawAssistantText) }
}

/// One conversation about a game: its books and every answer with its rating. A question follows the answer on screen,
/// or starts a new one (decision 2027-01-02-one-ask-screen); nobody starts or ends one by hand.
public struct GameSession: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var started: Date
    /// nil for the latest one. Older app versions call it the ongoing session.
    public var ended: Date?
    /// The books in play (core books and the add-ons in use), in the game's order. Other books: another conversation.
    public var books: [LibraryBook]
    /// Oldest first.
    public var turns: [SessionTurn]
    /// The language it's played in (#102): answers use only that language's books. nil: sessions from before, or a
    /// game whose books have no known language (every book).
    public var language: String?

    public init(id: UUID = UUID(), started: Date = .now, ended: Date? = nil, books: [LibraryBook],
                turns: [SessionTurn] = [], language: String? = nil) {
        self.id = id
        self.started = started
        self.ended = ended
        self.books = books
        self.turns = turns
        self.language = language
    }

    public var isOngoing: Bool { ended == nil }

    /// The add-ons it was played with ("Riverfolk", "Underworld").
    public var addOnTitles: [String] { books.filter { $0.role == .addOn }.map(\.title) }

    /// The add-on files it was played with: with the game's core books, the document its viewer shows.
    public var addOnFiles: Set<String> { Set(books.filter { $0.role == .addOn }.map(\.fileName)) }

    public func turn(_ id: UUID) -> SessionTurn? { turns.first { $0.id == id } }

    /// The conversation a follow-up continues: the latest run of turns asked about the same document (`books`, its
    /// files in order). A book added or removed mid-session changes the document, and earlier turns cite its old pages.
    public func context(for books: [String]) -> [Turn] {
        Array(turns.reversed().prefix { $0.books == books }.reversed()).map(\.conversationTurn)
    }
}

/// A game's conversations, saved as one JSON file per game next to the library index. At most one is ongoing: the one
/// asked in last (older app versions rely on it).
public struct SessionLog: Codable, Equatable, Sendable {
    public static let currentVersion = 1

    public var version: Int
    public var gameID: String
    /// Oldest first.
    public private(set) var sessions: [GameSession]

    public init(gameID: String, sessions: [GameSession] = []) {
        version = Self.currentVersion
        self.gameID = gameID
        self.sessions = sessions.sorted { $0.started < $1.started }
    }

    public var isEmpty: Bool { sessions.isEmpty }

    /// Every answer with its conversation, most recently asked first.
    public var answers: [(session: GameSession, turn: SessionTurn)] {
        sessions.flatMap { s in s.turns.map { (s, $0) } }.sorted { $0.turn.asked > $1.turn.asked }
    }

    public func session(_ id: UUID) -> GameSession? { sessions.first { $0.id == id } }

    /// The conversation an answer belongs to.
    public func session(of turnID: UUID) -> GameSession? { sessions.first { $0.turn(turnID) != nil } }

    /// The answer a game opens on: its last one, when it was asked less than `age` ago about the same books.
    public func recent(files: [String], within age: TimeInterval = 4 * 3600, now: Date = .now) -> (session: GameSession, turn: SessionTurn)? {
        guard let last = answers.first, now.timeIntervalSince(last.turn.asked) < age, last.turn.books == files else { return nil }
        return last
    }

    // MARK: Recording

    /// A completed answer (or the same one again: it replaces it) in conversation `id`, which starts here if it is new.
    public mutating func record(_ turn: SessionTurn, in id: UUID, books: [LibraryBook], language: String? = nil) {
        if session(id) == nil {
            sessions.append(GameSession(id: id, started: turn.asked, books: books, language: language))
        }
        for i in sessions.indices {
            if sessions[i].id != id {
                if sessions[i].ended == nil { sessions[i].ended = turn.asked }
                continue
            }
            sessions[i].ended = nil
            if let j = sessions[i].turns.firstIndex(where: { $0.id == turn.id }) { sessions[i].turns[j] = turn } else { sessions[i].turns.append(turn) }
        }
    }

    public mutating func rate(_ turnID: UUID, _ rating: Bool?) {
        for i in sessions.indices {
            if let j = sessions[i].turns.firstIndex(where: { $0.id == turnID }) { sessions[i].turns[j].rating = rating }
        }
    }

    // MARK: File

    public func data() throws -> Data {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        return try e.encode(self)
    }

    public init(data: Data) throws {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        let decoded = try d.decode(SessionLog.self, from: data)
        self.init(gameID: decoded.gameID, sessions: decoded.sessions)
    }
}
