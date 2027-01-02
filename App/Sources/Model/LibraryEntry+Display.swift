import AckshuallyCore

extension LibraryEntry {
    /// "7 rulebooks" under the name in My Games (nil for one book).
    var bookCountText: String? { books.count > 1 ? String(localized: "\(books.count) rulebooks", comment: "My Games row: the game's number of rulebooks (shown from 2)") : nil }

    /// The game with the books `session` was asked about: its core books and the add-ons in play then, in its language.
    /// Book names, roles and removals since then apply; an add-on added since isn't in play.
    func playing(_ session: GameSession) -> LibraryEntry {
        var game = self
        game.playLanguage = session.language
        let addOns = session.addOnFiles
        for i in game.books.indices where game.books[i].role == .addOn { game.books[i].ticked = addOns.contains(game.books[i].fileName) }
        return game
    }

    /// The add-ons in play, under the game's name; nil for a game that has none, so a forgotten one is never a surprise.
    var playingText: String? {
        guard books.contains(where: { $0.role == .addOn }) else { return nil }
        let addOns = booksInPlay.filter { $0.role == .addOn }.map(\.title)
        return addOns.isEmpty ? String(localized: "Base game only", comment: "Under a game's name: none of its add-ons is in play")
            : String(localized: "With \(addOns.formatted(.list(type: .and)))", comment: "Under a game's name: the add-ons in play, “Riverfolk and Underworld”")
    }

    /// The game's books with these file names.
    func books(_ names: [String]) -> [LibraryBook] { books.filter { names.contains($0.fileName) } }
}
