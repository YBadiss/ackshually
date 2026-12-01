import Foundation
import AckshuallyCore

/// Find Online's last step (S15, step 4): the processed books, already copied into the library folder, under one game:
/// an existing one when it matched (Add to Root) or a new one (Create Root). Each keeps its role (editable) and the
/// first pages' text. `batch` is the same `ImportBatch` S14's Add uses, so adding behaves exactly like it.
struct FoundStage: Equatable {
    struct Book: Equatable, Identifiable {
        var fileName: String
        var title: String
        var role: BookRole
        var source: String
        var firstPages: String
        var serverID: String
        /// #102: the server's detection or the search's row; nil: unknown.
        var language: String? = nil
        var id: String { fileName }
    }

    struct Failure: Equatable {
        var title: String
        var message: String
    }

    /// The game's name from the search ("Root").
    var name: String
    /// The game in My Games it matched; nil: none did.
    var existingID: String?
    /// Create a new game even though one matched.
    var createsNew: Bool
    var books: [Book]
    var failed: [Failure]
    /// The game page the search started from; nil from My Games.
    var gameID: String?
    private(set) var batch = ImportBatch(files: [])

    init(name: String, existingID: String?, createsNew: Bool, books: [Book], failed: [(String, String)], gameID: String?) {
        self.name = name
        self.existingID = existingID
        self.createsNew = createsNew
        self.books = books
        self.failed = failed.map { Failure(title: $0.0, message: $0.1) }
        self.gameID = gameID
    }

    var addsToExisting: Bool { existingID != nil && !createsNew }

    /// The group again, for the current target and roles.
    @MainActor mutating func rebuild(games: [LibraryEntry]) {
        let game = addsToExisting ? games.first { $0.id == existingID } : nil
        let titled = books.map { b in (b, game.map { LibraryModel.bookTitle(b.title, in: $0) } ?? b.title) }
        var batch = ImportBatch(files: titled.map { ($0.0.fileName, $0.1) }, preferredGameID: gameID)
        batch.apply(titled.map { b, title in
            RulebookSorter.Suggestion(fileName: b.fileName, target: game.map { .existing(id: $0.id) } ?? .new(name: name), role: b.role,
                                      title: title, reason: Self.reason(b), notARulebook: false)
        }, games: games, found: true)
        for b in books { if let l = b.language { batch.fillLanguage(b.fileName, l) } }
        self.batch = batch
    }

    mutating func setRole(_ fileName: String, _ role: BookRole) {
        guard let i = books.firstIndex(where: { $0.fileName == fileName }) else { return }
        books[i].role = role
        batch.setRole(fileName, role)
    }

    /// Under the title: the start of the first pages' text, and the site.
    static func reason(_ b: Book) -> String {
        let text = b.firstPages.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        guard !text.isEmpty else { return String(localized: "From \(b.source)", comment: "Find Online: where a downloaded book comes from; a website") }
        let excerpt = text.count > 70 ? text.prefix(70).trimmingCharacters(in: .whitespaces) + "…" : text
        return "“\(excerpt)” · \(b.source)"
    }
}
