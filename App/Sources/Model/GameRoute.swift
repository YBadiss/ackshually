import Foundation

/// What My Games pushes: a game to ask about, then its rulebook above it. Back goes to the questions, then to the games.
enum GameRoute: Hashable {
    case ask(Place)
    case rulebook(Place)

    /// Whose rulebooks: a library game's, or a file opened by a launch argument (`-pdfPath`, `-sample`) that is not part
    /// of the library.
    enum Place: Hashable {
        case game(id: String)
        case file(URL)

        var gameID: String? { if case .game(let id) = self { id } else { nil } }
    }

    var place: Place {
        switch self {
        case .ask(let place), .rulebook(let place): place
        }
    }

    var gameID: String? { place.gameID }

    static func game(_ id: String) -> GameRoute { .ask(.game(id: id)) }
}
