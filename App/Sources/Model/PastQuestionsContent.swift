import Foundation
import AckshuallyCore

/// Every question asked about a game: by day, newest first.
struct PastQuestionsContent: Equatable {
    struct Question: Identifiable, Equatable {
        var id: UUID
        var question: String
        var verdict: String
        /// The one on screen.
        var isCurrent = false
    }

    struct Day: Identifiable, Equatable {
        var title: String
        var questions: [Question]
        var id: String { title }
    }

    var days: [Day] = []

    var isEmpty: Bool { days.isEmpty }

    init(days: [Day] = []) {
        self.days = days
    }

    init(_ log: SessionLog, current: UUID?, now: Date = .now) {
        for (_, turn) in log.answers {
            let q = Question(id: turn.id, question: turn.answer.restatedQuestion, verdict: turn.answer.verdict, isCurrent: turn.id == current)
            let day = turn.asked.dayLabel(now: now)
            if days.last?.title == day {
                days[days.count - 1].questions.append(q)
            } else {
                days.append(Day(title: day, questions: [q]))
            }
        }
    }
}
