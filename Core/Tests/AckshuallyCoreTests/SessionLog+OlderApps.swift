import Foundation
@testable import AckshuallyCore

/// What app versions with sessions write: started, ended and resumed by hand. Their files still sync.
extension SessionLog {
    var ongoing: GameSession? { sessions.last { $0.isOngoing } }

    @discardableResult
    mutating func start(books: [LibraryBook], language: String? = nil, at date: Date = .now) -> GameSession {
        let s = GameSession(started: date, books: books, language: language)
        self = SessionLog(gameID: gameID, sessions: ended(at: date) + [s])
        return s
    }

    mutating func resume(_ id: UUID, at date: Date = .now) {
        self = SessionLog(gameID: gameID, sessions: ended(at: date).map { s in
            var s = s
            if s.id == id { s.ended = nil }
            return s
        })
    }

    mutating func record(_ turn: SessionTurn, in id: UUID) { record(turn, in: id, books: session(id)?.books ?? []) }

    private func ended(at date: Date) -> [GameSession] {
        sessions.map { s in
            var s = s
            s.ended = s.ended ?? date
            return s
        }
    }
}
