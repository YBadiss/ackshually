import UIKit
import AckshuallyCore

/// A deleted game (or several) or a removed book that can still be undone: shake, three-finger swipe, or Undo
/// on My Games' bar. Its PDFs wait in the pending-deletion folder until the app goes to the background.
struct Removal: Identifiable, Equatable {
    enum Kind: Equatable {
        case games([LibraryEntry])
        /// The book, the game it was in, and its place among that game's books.
        case book(LibraryBook, gameID: String, position: Int)
    }

    let id = UUID()
    var kind: Kind
    /// Covers to put back, so the rows don't re-render them.
    var covers: [String: UIImage] = [:]
    /// Deleted games' sessions (S12), saved again on Undo.
    var sessions: [SessionLog] = []

    var fileNames: [String] {
        switch kind {
        case .games(let games): games.flatMap(\.books).map(\.fileName)
        case .book(let book, _, _): [book.fileName]
        }
    }

    /// The bar's text: "Deleted Root", "Deleted 2 Games", "Removed Riverfolk".
    var message: String {
        switch kind {
        case .games(let games):
            games.count == 1 ? String(localized: "Deleted \(games[0].title)", comment: "Undo bar after deleting a game; its name")
                : String(localized: "Deleted \(games.count) Games", comment: "Undo bar after deleting several games")
        case .book(let book, _, _): String(localized: "Removed \(book.title)", comment: "Undo bar after removing a rulebook from a game; its title")
        }
    }

    /// The undo menu's "Undo Delete Game".
    var actionName: String {
        switch kind {
        case .games(let games):
            games.count == 1 ? String(localized: "Delete Game", comment: "Undo menu action name (“Undo Delete Game”)")
                : String(localized: "Delete Games", comment: "Undo menu action name, several games (“Undo Delete Games”)")
        case .book: String(localized: "Remove Rulebook", comment: "Undo menu action name (“Undo Remove Rulebook”)")
        }
    }
}
