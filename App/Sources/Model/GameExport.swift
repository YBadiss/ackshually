import Foundation
import CoreTransferable
import UniformTypeIdentifiers
import AckshuallyCore

/// Game Settings → Export Game (S11): one JSON file with the game, its books and every session (books, questions,
/// full answers and raw model output, model, tokens, ratings). Shared with `ShareLink`.
struct GameExport: Codable, Equatable, Transferable {
    var exported: Date
    var game: LibraryEntry
    var sessions: SessionLog

    init(game: LibraryEntry, sessions: SessionLog, exported: Date = .now) {
        self.exported = exported
        self.game = game
        self.sessions = sessions
    }

    /// "Root.json".
    var fileName: String {
        let name = game.title.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: " -")
        return "\(name).json"
    }

    func data() throws -> Data {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        e.outputFormatting = [.prettyPrinted, .sortedKeys]
        return try e.encode(self)
    }

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .json) { try $0.data() }
            .suggestedFileName { $0.fileName }
    }
}
