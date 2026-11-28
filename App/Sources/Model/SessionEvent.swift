import Foundation
import AckshuallyCore

/// What an open session's viewer reports to be saved (S12): a completed answer, or a 👍/👎 on one.
/// `AnswerSession` sends them; `SessionsModel` records them in the game's log.
enum SessionEvent: Equatable {
    case answered(SessionTurn)
    /// The answer's id and its rating (nil: cleared).
    case rated(UUID, Bool?)
}
