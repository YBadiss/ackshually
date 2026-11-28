import Foundation
import AckshuallyCore

extension GameSession {
    /// When it was played: "Tonight" (today from 17:00), "Today", "Yesterday", a weekday within the week
    /// ("Saturday"), else the date ("14 Nov", with the year when it isn't this year's).
    func dayLabel(now: Date = .now, calendar: Calendar = .current) -> String {
        let day = calendar.startOfDay(for: started)
        let today = calendar.startOfDay(for: now)
        let days = calendar.dateComponents([.day], from: day, to: today).day ?? 0
        switch days {
        case 0: return calendar.component(.hour, from: started) >= 17 ? "Tonight" : "Today"
        case 1: return "Yesterday"
        case 2..<7: return started.formatted(.dateTime.weekday(.wide))
        default:
            let sameYear = calendar.component(.year, from: started) == calendar.component(.year, from: now)
            return sameYear ? started.formatted(.dateTime.day().month(.abbreviated))
                            : started.formatted(.dateTime.day().month(.abbreviated).year())
        }
    }

    /// The game page's hero (S13): "Started tonight", "Started yesterday", "Started Saturday", "Started 14 Nov".
    func startedText(now: Date = .now, calendar: Calendar = .current) -> String {
        let day = dayLabel(now: now, calendar: calendar)
        return "Started " + (["Tonight", "Today", "Yesterday"].contains(day) ? day.lowercased() : day)
    }

    /// The session's books for the hero's pile: core books first, add-ons after (drawn on top).
    var pileFileNames: [String] {
        books.filter { $0.role == .core }.map(\.fileName) + books.filter { $0.role == .addOn }.map(\.fileName)
    }

    /// "6 questions", "1 question", "No questions yet".
    var questionCountText: String {
        switch turns.count {
        case 0: "No questions yet"
        case 1: "1 question"
        case let n: "\(n) questions"
        }
    }

    /// Under the day: "Riverfolk, Underworld · 6 questions" (the count alone without add-ons).
    var detail: String {
        addOnTitles.isEmpty ? questionCountText : "\(addOnTitles.joined(separator: ", ")) · \(questionCountText)"
    }

    /// The viewer's subtitle: the add-ons in play ("Riverfolk, Underworld"); a past session also says when it was.
    func viewerSubtitle(now: Date = .now) -> String {
        let books = addOnTitles.joined(separator: ", ")
        guard !isOngoing else { return books }
        return books.isEmpty ? dayLabel(now: now) : "\(dayLabel(now: now)) · \(books)"
    }
}
