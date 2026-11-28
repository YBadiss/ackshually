import Foundation
import AckshuallyCore

/// A row of My Games' Playing section (S1): a game's ongoing session, resumed in one tap.
struct PlayingItem: Identifiable, Equatable {
    var gameID: String
    var sessionID: UUID
    var title: String
    /// "Tonight · Riverfolk, Underworld · 6 questions".
    var detail: String
    /// The cover book's file name (its cover is in `LibraryModel.covers`).
    var coverFile: String?
    var id: UUID { sessionID }

    init(gameID: String, sessionID: UUID, title: String, detail: String, coverFile: String?) {
        self.gameID = gameID
        self.sessionID = sessionID
        self.title = title
        self.detail = detail
        self.coverFile = coverFile
    }

    init(game: LibraryEntry, session: GameSession, now: Date = .now) {
        self.init(gameID: game.id, sessionID: session.id, title: game.title, detail: "\(session.dayLabel(now: now)) · \(session.detail)",
                  coverFile: game.coverBook?.fileName)
    }
}

extension LibraryModel {
    /// The Playing section: each game's ongoing session, most recently started first.
    var playing: [PlayingItem] {
        sessions.playing.compactMap { p in game(p.gameID).map { PlayingItem(game: $0, session: p.session) } }
    }
}
