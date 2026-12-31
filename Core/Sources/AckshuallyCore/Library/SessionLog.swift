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

/// One game night (S12): when it started and ended, the books in play, and every answer with its rating. Turns keep
/// stable ids, so later work (#51: memories distilled at End Session) can point at the answers it came from.
public struct GameSession: Codable, Equatable, Sendable, Identifiable {
    public var id: UUID
    public var started: Date
    /// nil while ongoing.
    public var ended: Date?
    /// The books in play when it started (core books and the ticked add-ons), in the game's order. Fixed for the session.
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

/// A game's sessions (S12), saved as one JSON file per game next to the library index. Keeps the one rule:
/// at most one session is ongoing; starting or resuming one ends the other.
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

    public var ongoing: GameSession? { sessions.last { $0.isOngoing } }

    /// Ended sessions, most recently started first.
    public var past: [GameSession] { sessions.filter { !$0.isOngoing }.reversed() }

    /// Every 👍 answer with its session, most recently asked first (the game page's Good Answers; #51 turns them
    /// into rulings).
    public var goodAnswers: [(session: GameSession, turn: SessionTurn)] {
        sessions.flatMap { s in s.turns.filter { $0.rating == true }.map { (s, $0) } }.sorted { $0.turn.asked > $1.turn.asked }
    }

    public func session(_ id: UUID) -> GameSession? { sessions.first { $0.id == id } }

    // MARK: Starting and ending

    /// Start Session: a new ongoing session with `books`, played in `language`; the one ongoing before it ends now.
    @discardableResult
    public mutating func start(books: [LibraryBook], language: String? = nil, id: UUID = UUID(), at date: Date = .now) -> GameSession {
        endOngoing(at: date)
        let s = GameSession(id: id, started: date, books: books, language: language)
        sessions.append(s)
        return s
    }

    /// End Session. Already ended or unknown: nothing changes.
    public mutating func end(_ id: UUID, at date: Date = .now) {
        update(id) { if $0.ended == nil { $0.ended = date } }
    }

    /// Resume Session (a past one): it becomes the ongoing session; the one ongoing before it ends now.
    public mutating func resume(_ id: UUID, at date: Date = .now) {
        guard let s = session(id), !s.isOngoing else { return }
        endOngoing(at: date)
        update(id) { $0.ended = nil }
    }

    private mutating func endOngoing(at date: Date) {
        for i in sessions.indices where sessions[i].ended == nil { sessions[i].ended = date }
    }

    // MARK: Recording

    /// A completed answer (or the same turn again: it replaces it).
    public mutating func record(_ turn: SessionTurn, in id: UUID) {
        update(id) { s in
            if let i = s.turns.firstIndex(where: { $0.id == turn.id }) { s.turns[i] = turn } else { s.turns.append(turn) }
        }
    }

    public mutating func rate(_ turnID: UUID, _ rating: Bool?, in id: UUID) {
        update(id) { s in
            guard let i = s.turns.firstIndex(where: { $0.id == turnID }) else { return }
            s.turns[i].rating = rating
        }
    }

    private mutating func update(_ id: UUID, _ change: (inout GameSession) -> Void) {
        guard let i = sessions.firstIndex(where: { $0.id == id }) else { return }
        change(&sessions[i])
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
