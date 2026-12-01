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
        guard stage.addsToExisting, let existingTitle else { return "Create \(title)" }
        return books.count == 1 ? "Add a Book to \(existingTitle)" : "Add \(books.count) Books to \(existingTitle)"
    }

    /// "2 of 3 ready · 1 failed: Law of Rootbotics (The file is gone from the site)"; nil when none failed.
    var failureNote: String? {
        guard !stage.failed.isEmpty else { return nil }
        let total = books.count + stage.failed.count
        let list = stage.failed.map { "\($0.title) (\($0.message))" }.formatted(.list(type: .and))
        return "\(books.count) of \(total) ready · \(stage.failed.count) failed: \(list)"
    }

    /// Under the title, what the checkmark does: "New game · 3 books", "Adding 2 books".
    var subtitle: String {
        let n = books.count == 1 ? "1 book" : "\(books.count) books"
        return stage.addsToExisting ? "Adding \(n)" : "New game · \(n)"
    }

    /// The header above the books: "New game" / "In My Games".
    var badge: String { stage.addsToExisting ? "In My Games" : "New game" }

    func isLastCore(_ fileName: String) -> Bool { stage.batch.isLastCore(fileName) }
}
