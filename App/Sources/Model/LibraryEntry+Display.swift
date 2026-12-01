import AckshuallyCore

extension LibraryEntry {
    /// "7 rulebooks" under the name in My Games (nil for one book).
    var bookCountText: String? { books.count > 1 ? String(localized: "\(books.count) rulebooks", comment: "My Games row: the game's number of rulebooks (shown from 2)") : nil }

    /// The game as `session` plays it: its core books and the add-ons ticked when the session started (S12), in the
    /// session's language (#102). Book names, roles and removals since then apply; an add-on added since isn't in play.
    func playing(_ session: GameSession) -> LibraryEntry {
        var game = self
        game.playLanguage = session.language
        let addOns = session.addOnFiles
        for i in game.books.indices where game.books[i].role == .addOn { game.books[i].ticked = addOns.contains(game.books[i].fileName) }
        return game
    }
}
