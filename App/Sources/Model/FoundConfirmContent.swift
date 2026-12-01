import Foundation
import AckshuallyCore

/// What Find Online's confirm step (S15, step 4) says, from `FoundStage`: the game, the one button's label, the
/// target choice when a game matched, and what failed.
struct FoundConfirmContent: Equatable {
    var stage: FoundStage
    /// The matched game's name in My Games.
    var existingTitle: String?

    init(stage: FoundStage, games: [LibraryEntry]) {
        self.stage = stage
        existingTitle = stage.existingID.flatMap { id in games.first { $0.id == id }?.title }
    }

    var group: ImportBatch.Group? { stage.batch.groups.first }
    var books: [ImportBatch.Book] { group?.books ?? [] }

    /// The game's name, as the step's title.
    var title: String { stage.addsToExisting ? existingTitle ?? stage.name : group?.name ?? stage.name }

    /// The step's confirm (the system checkmark) as VoiceOver says it: "Create Root", "Add 2 Books to Root".
    var confirmLabel: String {
        guard stage.addsToExisting, let existingTitle else {
            return String(localized: "Create \(title)", comment: "Find Online: VoiceOver label of the checkmark that creates the game; its name")
        }
        return String(localized: "Add \(books.count) Books to \(existingTitle)",
                      comment: "Find Online: VoiceOver label of the checkmark; the number of books, then the game in My Games")
    }

    /// "2 of 3 ready · 1 failed: Law of Rootbotics (The file is gone from the site)"; nil when none failed.
    var failureNote: String? {
        guard !stage.failed.isEmpty else { return nil }
        let total = books.count + stage.failed.count
        let list = stage.failed.map { "\($0.title) (\($0.message))" }.formatted(.list(type: .and))
        return String(localized: "\(books.count) of \(total) ready · \(stage.failed.count) failed: \(list)",
                      comment: "Find Online: books ready of the total, how many failed, then each failed book with why")
    }

    /// Under the title, what the checkmark does: "New game · 3 books", "Adding 2 books".
    var subtitle: String {
        stage.addsToExisting ? String(localized: "Adding \(books.count) books", comment: "Find Online: subtitle when the books go to a game in My Games")
            : String(localized: "New game · \(books.count) books", comment: "Find Online: subtitle when a new game is created; its number of books")
    }

    /// The header above the books: "New game" / "In My Games".
    var badge: String { stage.addsToExisting ? AddRulebooksContent.inMyGames : AddRulebooksContent.newGame }

    func isLastCore(_ fileName: String) -> Bool { stage.batch.isLastCore(fileName) }
}
