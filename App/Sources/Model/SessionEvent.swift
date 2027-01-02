import Foundation
import AckshuallyCore

/// What an open game reports to be saved: a completed answer, or a 👍/👎 on one. `AnswerSession` sends them;
/// `SessionsModel` records them in the game's log.
enum SessionEvent: Equatable {
    case answered(SessionTurn)
    /// A photo of the answer that follows.
    case photo(QuestionPhoto)
    /// The answer's id and its rating (nil: cleared).
    case rated(UUID, Bool?)
}
