import Foundation

extension Date {
    /// When something was asked, as a list's heading: "Tonight" (today from 17:00), "Today", "Yesterday", a weekday within
    /// the week ("Saturday"), else the date ("14 Nov", with the year when it isn't this year's).
    func dayLabel(now: Date = .now, calendar: Calendar = .current) -> String {
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: self), to: calendar.startOfDay(for: now)).day ?? 0
        switch days {
        case 0:
            return calendar.component(.hour, from: self) >= 17
                ? String(localized: "Tonight", comment: "When questions were asked: today from 17:00 (a heading)")
                : String(localized: "Today", comment: "When questions were asked (a heading)")
        case 1: return String(localized: "Yesterday", comment: "When questions were asked (a heading)")
        // French weekdays are lowercase; a heading starts with a capital.
        case 2..<7: return formatted(.dateTime.weekday(.wide)).uppercasedFirst
        default:
            let isThisYear = calendar.component(.year, from: self) == calendar.component(.year, from: now)
            return isThisYear ? formatted(.dateTime.day().month(.abbreviated)) : formatted(.dateTime.day().month(.abbreviated).year())
        }
    }
}
