import Foundation
import AckshuallyCore

extension GameSession {
    /// When it was played.
    enum Day: Equatable {
        case tonight, today, yesterday
        /// Within the week: "Saturday".
        case weekday(String)
        /// Older: "14 Nov" (with the year when it isn't this year's).
        case date(String)
    }

    func day(now: Date = .now, calendar: Calendar = .current) -> Day {
        let day = calendar.startOfDay(for: started)
        let today = calendar.startOfDay(for: now)
        let days = calendar.dateComponents([.day], from: day, to: today).day ?? 0
        switch days {
        case 0: return calendar.component(.hour, from: started) >= 17 ? .tonight : .today
        case 1: return .yesterday
        case 2..<7: return .weekday(started.formatted(.dateTime.weekday(.wide)))
        default:
            let sameYear = calendar.component(.year, from: started) == calendar.component(.year, from: now)
            return .date(sameYear ? started.formatted(.dateTime.day().month(.abbreviated))
                                  : started.formatted(.dateTime.day().month(.abbreviated).year()))
        }
    }

    /// When it was played, as a row's title: "Tonight" (today from 17:00), "Today", "Yesterday", a weekday within the
    /// week ("Saturday"), else the date ("14 Nov", with the year when it isn't this year's).
    func dayLabel(now: Date = .now, calendar: Calendar = .current) -> String {
        switch day(now: now, calendar: calendar) {
        case .tonight: String(localized: "Tonight", comment: "When a session was played: today from 17:00 (a row title)")
        case .today: String(localized: "Today", comment: "When a session was played (a row title)")
        case .yesterday: String(localized: "Yesterday", comment: "When a session was played (a row title)")
        // French weekdays are lowercase; a row title starts with a capital.
        case .weekday(let w): w.uppercasedFirst
        case .date(let d): d
        }
    }

    /// The game page's hero (S13): "Started tonight", "Started yesterday", "Started Saturday", "Started on 14 Nov".
    func startedText(now: Date = .now, calendar: Calendar = .current) -> String {
        switch day(now: now, calendar: calendar) {
        case .tonight: String(localized: "Started tonight", comment: "Game page: when the ongoing session started")
        case .today: String(localized: "Started today", comment: "Game page: when the ongoing session started")
        case .yesterday: String(localized: "Started yesterday", comment: "Game page: when the ongoing session started")
        case .weekday(let w): String(localized: "Started \(w)", comment: "Game page: when the ongoing session started; a weekday")
        case .date(let d): String(localized: "Started on \(d)", comment: "Game page: when the ongoing session started; a date, “14 Nov”")
        }
    }

    /// The session's books for the hero's pile: core books first, add-ons after (drawn on top).
    var pileFileNames: [String] {
        books.filter { $0.role == .core }.map(\.fileName) + books.filter { $0.role == .addOn }.map(\.fileName)
    }

    /// "6 questions", "1 question", "No questions yet".
    var questionCountText: String {
        turns.isEmpty ? String(localized: "No questions yet", comment: "A session with no question asked")
            : String(localized: "\(turns.count) questions", comment: "How many questions a session has")
    }

    /// Under the day: "Riverfolk, Underworld · 6 questions" (the count alone without add-ons).
    var detail: String {
        addOnTitles.isEmpty ? questionCountText : "\(addOnTitles.formatted(.list(type: .and, width: .narrow))) · \(questionCountText)"
    }

    /// The viewer's subtitle: the language's flag and the add-ons in play ("🇫🇷 · Riverfolk, Underworld"); a past
    /// session also says when it was.
    func viewerSubtitle(now: Date = .now) -> String {
        let books = addOnTitles.isEmpty ? nil : addOnTitles.formatted(.list(type: .and, width: .narrow))
        let parts = [language.map(LanguageDisplay.flag)] + [isOngoing ? nil : dayLabel(now: now)] + [books]
        return parts.compactMap { $0 }.joined(separator: " · ")
    }
}
