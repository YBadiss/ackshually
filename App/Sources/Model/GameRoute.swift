import Foundation

/// What My Games pushes: a game's page (S13), a session of a game in the viewer (S12; pushed above its game's
/// page), or a file opened by a launch argument (`-pdfPath`, `-sample`) that is not part of the library.
enum GameRoute: Hashable {
    case game(id: String)
    case session(gameID: String, id: UUID)
    case file(URL)

    /// The library game this route belongs to (nil for a file).
    var gameID: String? {
        switch self {
        case .game(let id), .session(let id, _): id
        case .file: nil
        }
    }
}
