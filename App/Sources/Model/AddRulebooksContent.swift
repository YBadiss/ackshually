import Foundation
import AckshuallyCore

/// What the "Add N Rulebooks" sheet (S14) shows: the review batch and where each book can move. Built from
/// `ImportBatch` and My Games; the leaf views render it.
struct AddRulebooksContent: Equatable {
    /// One entry of a row's Move to… menu.
    struct MoveTarget: Identifiable, Equatable {
        enum Kind: Equatable {
            /// A group already in the sheet.
            case group(String)
            /// A game in My Games with no group in the sheet yet.
            case game(String)
        }
        var kind: Kind
        var title: String
        var id: String {
            switch kind {
            case .group(let id): "group:\(id)"
            case .game(let id): "game:\(id)"
            }
        }
    }

    var batch: ImportBatch
    /// Games in My Games, for Move to…
    var games: [(id: String, title: String)]

    init(batch: ImportBatch, games: [LibraryEntry]) {
        self.batch = batch
        self.games = games.map { ($0.id, $0.title) }
    }

    static func == (a: Self, b: Self) -> Bool {
        a.batch == b.batch && a.games.map(\.id) == b.games.map(\.id) && a.games.map(\.title) == b.games.map(\.title)
    }

    /// Cancel asks first (and the sheet can't be swiped away) once something was changed here (#31).
    var asksBeforeDiscarding: Bool { batch.hasEdits }

    /// "Discard 13 Rulebooks", "Discard the Rulebook": the confirmation's destructive button.
    var discardTitle: String {
        let n = batch.fileNames.count
        return String(localized: "Discard \(n) Rulebooks", comment: "Add Rulebooks: the destructive button of the discard dialog; the number of picked files")
    }

    /// "Add 13 Rulebooks", "Add a Rulebook".
    var title: String {
        let n = batch.fileNames.count
        return String(localized: "Add \(n) Rulebooks", comment: "Add Rulebooks sheet title; the number of picked files")
    }

    var canAdd: Bool { !batch.isSorting && batch.bookCount > 0 }

    /// The note under the groups.
    var note: String? {
        switch batch.origin {
        case .sorting: nil
        case .suggested: String(localized: "Suggested from the titles and first pages. Check the groups before adding.", comment: "Add Rulebooks: note under the groups")
        case .found: String(localized: "Downloaded from the publishers' sites. Check the games and kinds before adding.", comment: "Add Rulebooks: note under the groups")
        case .unsorted:
            String(localized: "Sort these yourself: drag a rulebook onto another game, or long-press it → Move to.", comment: "Add Rulebooks: note when no suggestion came; “Move to” is the menu item")
        }
    }

    /// "New game" / "In My Games".
    static func badge(_ group: ImportBatch.Group) -> String { group.isNew ? newGame : inMyGames }
    static var newGame: String { String(localized: "New game", comment: "Badge on a group of rulebooks that becomes a new game") }
    static var inMyGames: String { String(localized: "In My Games", comment: "Badge on a group of rulebooks that goes to a game already in My Games") }

    /// Every other group of the sheet, then games of My Games not in it yet.
    func moveTargets(for fileName: String) -> [MoveTarget] {
        let current = batch.group(containing: fileName)?.id
        let inSheet = batch.groups.filter { $0.id != current }.map { MoveTarget(kind: .group($0.id), title: $0.name) }
        let taken = Set(batch.groups.compactMap { if case .existing(let id) = $0.target { id } else { nil } })
        let others = games.filter { !taken.contains($0.id) }.map { MoveTarget(kind: .game($0.id), title: $0.title) }
        return inSheet + others
    }
}
