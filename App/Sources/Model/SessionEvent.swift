import Foundation
import AckshuallyCore

/// What an open game reports to be saved: a completed answer and its photos. `AnswerSession` sends them;
/// `SessionsModel` records them in the game's log.
enum SessionEvent: Equatable {
    case answered(SessionTurn)
    /// A photo of the answer that follows.
    case photo(QuestionPhoto)
}
