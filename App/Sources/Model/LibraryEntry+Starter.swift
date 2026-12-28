import Foundation
import AckshuallyCore

extension LibraryEntry {
    /// The questions to try on Chess (S13), the same as the web's (`Web/app/starter.ts`).
    static var starterQuestions: [String] {
        [String(localized: "Can I castle out of check?", comment: "A question about chess to tap; it's asked as is"),
         String(localized: "Is stalemate a win?", comment: "A question about chess to tap; it's asked as is"),
         String(localized: "What is en passant?", comment: "A question about chess to tap; it's asked as is")]
    }

    /// Those not asked yet; none for another game.
    func questionsToTry(after log: SessionLog) -> [String] {
        guard isStarter else { return [] }
        let asked = Set(log.sessions.flatMap(\.turns).map(\.question))
        return Self.starterQuestions.filter { !asked.contains($0) }
    }

    /// Chess as it came: nobody has opened it.
    var isUntouchedStarter: Bool { isStarter && lastOpened <= added }
}
