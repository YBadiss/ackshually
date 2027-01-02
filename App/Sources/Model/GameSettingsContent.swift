import Foundation
import AckshuallyCore

/// A game's settings: what it's played with (add-ons, and the language when its rulebooks come in several) and its
/// rulebooks. A change applies from the next question.
struct GameSettingsContent: Equatable {
    /// What removing a book does.
    enum Removal: Equatable {
        /// The last core book of a game with other books stays.
        case none
        /// Goes at once; Undo on the bar (or shake) brings it back.
        case undoable
        /// The game's only book: "Delete <game>?" first, since the game goes with it.
        case asksToDeleteGame
    }

    struct Book: Identifiable, Equatable {
        var fileName: String
        var title: String
        var role: BookRole
        /// Core books always; add-ons when played with.
        var inPlay = true
        /// The game's last core book can't be removed or made an add-on.
        var isLastCore = false
        /// The game's only book: removing it deletes the game (after asking).
        var isOnlyBook = false
        /// ISO 639-1, "multi", or nil while unknown (#102).
        var language: String?
        var id: String { fileName }

        var removal: Removal { isOnlyBook ? .asksToDeleteGame : isLastCore ? .none : .undoable }
    }

    var title: String
    var books: [Book]
    /// The languages it can be played in (each with a core book), and the one picked.
    var languages: [String] = []
    var language: String?

    /// Those of the language picked.
    var addOns: [Book] { books.filter { b in b.role == .addOn && (language == nil || b.language == nil || b.language == language || b.language == BookLanguage.multi) } }
    var hasLanguages: Bool { languages.count > 1 }

    init(title: String, books: [Book], languages: [String] = [], language: String? = nil) {
        self.title = title
        self.books = books
        self.languages = languages
        self.language = language
    }

    /// `preferred`: the device's languages, for a game whose language isn't picked yet.
    init(_ game: LibraryEntry, preferred: [String] = []) {
        let played = game.forNextSession(preferring: preferred)
        let books = played.books.map {
            Book(fileName: $0.fileName, title: $0.title, role: $0.role, inPlay: $0.inPlay, isLastCore: game.isLastCore($0.fileName),
                 isOnlyBook: game.isOnlyBook($0.fileName), language: $0.language)
        }
        self.init(title: game.title, books: books.filter { $0.role == .core } + books.filter { $0.role == .addOn },
                  languages: played.languages, language: played.playLanguage)
    }
}
