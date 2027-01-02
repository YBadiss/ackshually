import Foundation
import AckshuallyCore

/// Every question asked about a game: the 👍 answers first, then the others by day, newest first.
struct PastQuestionsContent: Equatable {
    struct Question: Identifiable, Equatable {
        var id: UUID
        var question: String
        var verdict: String
        var rating: Bool?
        /// The one on screen.
        var isCurrent = false
    }

    struct Day: Identifiable, Equatable {
        var title: String
        var questions: [Question]
        var id: String { title }
    }

    var good: [Question] = []
    var days: [Day] = []

    var isEmpty: Bool { good.isEmpty && days.isEmpty }

    init(good: [Question] = [], days: [Day] = []) {
        self.good = good
        self.days = days
    }

    init(_ log: SessionLog, current: UUID?, now: Date = .now) {
        for (_, turn) in log.answers {
            let q = Question(id: turn.id, question: turn.answer.restatedQuestion, verdict: turn.answer.verdict, rating: turn.rating, isCurrent: turn.id == current)
            let day = turn.asked.dayLabel(now: now)
            if turn.rating == true {
                good.append(q)
            } else if days.last?.title == day {
                days[days.count - 1].questions.append(q)
            } else {
                days.append(Day(title: day, questions: [q]))
            }
        }
    }
}
