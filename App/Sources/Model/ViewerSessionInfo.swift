import Foundation
import AckshuallyCore

/// What the viewer shows about the session it is open on (S12): the game as the title, the add-ons in play as the
/// subtitle (and the day, for a past session), and whether resuming it would end another ongoing session.
struct ViewerSessionInfo: Equatable {
    var gameTitle: String
    var subtitle: String
    var isOngoing: Bool
    /// The game's other ongoing session, which Resume Session would end ("Tonight", 6 questions).
    var otherOngoing: GamePageContent.Session?

    init(gameTitle: String, subtitle: String, isOngoing: Bool, otherOngoing: GamePageContent.Session? = nil) {
        self.gameTitle = gameTitle
        self.subtitle = subtitle
        self.isOngoing = isOngoing
        self.otherOngoing = otherOngoing
    }

    init(game: LibraryEntry, session: GameSession, log: SessionLog, now: Date = .now) {
        let other = log.ongoing.flatMap { $0.id == session.id ? nil : $0 }
        self.init(gameTitle: game.title, subtitle: session.viewerSubtitle(now: now), isOngoing: session.isOngoing,
                  otherOngoing: other.map { GamePageContent.Session($0, now: now) })
    }
}
