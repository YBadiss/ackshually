import Foundation
import AckshuallyCore

/// The viewer's ⋯ → Questions (S12): a session's questions in the order asked, with their verdicts and ratings, and
/// which one is on screen.
struct SessionQuestionsContent: Equatable {
    struct Question: Identifiable, Equatable {
        var id: UUID
        var question: String
        var verdict: String
        var rating: Bool?
        var isCurrent: Bool
    }

    /// "Tonight".
    var day: String
    /// "21:04".
    var started: String
    var questions: [Question]
    var isOngoing: Bool

    init(day: String, started: String, questions: [Question], isOngoing: Bool) {
        self.day = day
        self.started = started
        self.questions = questions
        self.isOngoing = isOngoing
    }

    init(_ s: GameSession, current: UUID?, now: Date = .now) {
        self.init(day: s.dayLabel(now: now), started: s.started.formatted(date: .omitted, time: .shortened),
                  questions: s.turns.map {
                      Question(id: $0.id, question: $0.answer.restatedQuestion, verdict: $0.answer.verdict, rating: $0.rating,
                               isCurrent: $0.id == current)
                  },
                  isOngoing: s.isOngoing)
    }

    /// "Tonight · 21:04", under the sheet's title.
    var subtitle: String { "\(day) · \(started)" }
}
