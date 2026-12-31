import Foundation

/// What Game Night says to cover the seconds before an answer: every line once, in a new order each time, before any comes back.
struct WaitingLines {
    /// How many are fetched ahead: they must come at once, and most evenings don't need them all.
    static let ahead = 2

    private var coming = all.shuffled()

    var upcoming: [String] { Array(coming.prefix(Self.ahead)) }

    mutating func next() -> String {
        let line = coming.removeFirst()
        // The one just said isn't among the next ones.
        if coming.count < Self.ahead { coming += Self.all.filter { $0 != line && !coming.contains($0) }.shuffled() }
        return line
    }

    /// True whatever the answer is, and short: it may already be on its way.
    static var all: [String] {
        [String(localized: "Let me check.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Hold on, I know this one.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Give me a second.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Ooh, good question.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Flipping through the rulebook.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Nobody touch anything.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Hands off the board, I'm checking.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Let's see what the rules say.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "I read the rulebook so you don't have to.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "One moment, this is serious.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Let me settle this.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Okay, everybody breathe.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Someone's about to be right.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Ah, a classic.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Don't flip the table just yet.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "I was hoping someone would ask.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "No cheating while I look.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Let me find the right page.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Stay friends, I'm on it.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Drumroll, please.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Hmm, let me think.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Checking the fine print.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "Place your bets.", comment: "Game Night, spoken while the answer comes"),
         String(localized: "I live for this.", comment: "Game Night, spoken while the answer comes")]
    }
}
