import Foundation

/// The books in play that can't be asked about yet: still being read, or one that couldn't be. Every book is read once,
/// before its first question.
enum BookReading: Equatable {
    /// `seconds`: about how long is left (nil: not known yet). `scans`: the scanned pages among them.
    case underway(pages: Int, seconds: Int?, scans: Scans = Scans())
    case failed(title: String)

    struct Scans: Equatable {
        var done = 0
        var total = 0
    }

    /// More pages than this is worth a remark.
    static let long = 80

    /// What the meeple says while it reads. `line`: how many it has said already.
    func words(line: Int) -> String {
        switch self {
        case .failed(let title): String(localized: "I couldn't read “\(title)”.", comment: "A rulebook the server couldn't read; its title")
        case .underway(let pages, _, _):
            if line > 0 {
                Self.asides[(line - 1) % Self.asides.count]
            } else if pages > Self.long {
                String(localized: "\(pages) pages! Let me read it first.", comment: "The meeple, before the first question about a long rulebook")
            } else {
                String(localized: "Let me read the rules first.", comment: "The meeple, before the first question about a rulebook")
            }
        }
    }

    /// Under it: how long is left, or what to do.
    var hint: String {
        switch self {
        case .failed: String(localized: "Give me another go at it.", comment: "Under “I couldn't read …”, above Try Again")
        case .underway(_, let seconds, let scans):
            [scans.done < scans.total && scans.total > 2
                ? String(localized: "Scanned pages: \(scans.done) of \(scans.total).", comment: "While the server reads scanned pages") : nil,
             seconds.map(Self.timeLeft),
             String(localized: "Only this once.", comment: "Reading a rulebook before its first question: it's never read again")]
                .compactMap { $0 }.joined(separator: " ")
        }
    }

    private static func timeLeft(_ seconds: Int) -> String {
        if seconds <= 20 { return String(localized: "A few seconds left.", comment: "Reading a rulebook") }
        if seconds <= 50 { return String(localized: "Less than a minute left.", comment: "Reading a rulebook") }
        let minutes = (seconds + 59) / 60
        return minutes == 1 ? String(localized: "About a minute left.", comment: "Reading a rulebook")
            : String(localized: "About \(minutes) minutes left.", comment: "Reading a rulebook; 2 or more")
    }

    /// Said one after the other: a long book takes a minute or two.
    private static var asides: [String] {
        [String(localized: "So far, so good.", comment: "The meeple, reading a rulebook"),
         String(localized: "Ooh, a table.", comment: "The meeple, reading a rulebook"),
         String(localized: "Who wrote this? I love it.", comment: "The meeple, reading a rulebook"),
         String(localized: "I'm not skipping the fine print.", comment: "The meeple, reading a rulebook"),
         String(localized: "Wait, you can do that?", comment: "The meeple, reading a rulebook"),
         String(localized: "This will settle so many arguments.", comment: "The meeple, reading a rulebook")]
    }
}
