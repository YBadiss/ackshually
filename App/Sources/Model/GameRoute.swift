import Foundation

/// What My Games pushes: a game to ask about, in Talk or in Rules (`GameMode`). Back always goes to the games.
enum GameRoute: Hashable {
    /// A library game, by id.
    case game(String)
    /// A file opened by a launch argument (`-pdfPath`, `-sample`) that is not part of the library.
    case file(URL)

    var gameID: String? { if case .game(let id) = self { id } else { nil } }
}
