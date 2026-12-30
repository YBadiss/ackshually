import UIKit
import AckshuallyCore

/// The files behind My Games: the index, the imported PDFs, the joined documents of games with several books
/// in play, the covers, and each game's sessions (S12). Live: `FileLibraryStorage` (Application Support/Rulebooks, Caches/Joined,
/// `CoverCache`); previews and tests: `InMemoryLibraryStorage`.
protocol LibraryStorage: Sendable {
    func loadIndex() -> LibraryIndex
    func save(_ index: LibraryIndex)
    /// Empties My Games: the index and every imported copy.
    func reset() -> LibraryIndex
    func url(for fileName: String) -> URL
    /// Copies a picked (security-scoped) file into the library under a name no other book has; returns the copy.
    func importPDF(from picked: URL) throws -> URL
    /// Add: a copied file takes its name in the library (its fingerprint); returns it.
    func adopt(fileName: String) -> String
    /// A shared file was copied in (or refused): iOS's copy of it in `Documents/Inbox` is deleted (#55).
    func discardInboxCopy(_ url: URL)
    /// The document for a game's books in play (joined and cached when there are several). Slow the first
    /// time a set is joined: call it off the main thread.
    func load(_ game: LibraryEntry) -> LoadedRulebook?
    /// The sample rulebook inside the library folder (written on first use).
    func sampleRulebook() throws -> URL
    /// The sample's made-up add-on, Solar Expansion (written on first use).
    func sampleExpansion() throws -> URL
    /// The book's PDF is on this device (a synced game's books arrive when it's first opened).
    func hasFile(_ fileName: String) -> Bool
    /// A synced book's PDF, just downloaded. False when it isn't a readable PDF.
    func store(_ data: Data, as fileName: String) -> Bool
    /// What the account's library was at the last sync (nil: never synced).
    func loadSync() -> LibrarySync?
    func save(_ sync: LibrarySync?)
    /// Another account signs in: the library of `account`, with changes it never sent, is put away, and comes back when it
    /// signs in here again (`bringBack`; false: nothing was put away).
    func setAside(account: String)
    func bringBack(account: String) -> Bool
    /// A book's bytes replaced by its OCR'd copy (same pages, with a text layer: #56).
    func replace(fileName: String, with data: Data)
    /// Removes the imported copy and its cached covers.
    func delete(fileName: String) async
    /// Deleting a game or removing a book: the copy leaves the library but waits in a pending-deletion folder,
    /// so the delete can be undone until `purgePending`.
    func moveToPending(fileName: String)
    /// Undo: the pending copies go back into the library, all or none (false if one can't).
    func restoreFromPending(fileNames: [String]) -> Bool
    /// Deletes the pending copies and their cached covers (the app went to the background, or launched).
    func purgePending() async
    func title(of url: URL) -> String
    /// Every game's sessions (one log per game; none for libraries from before sessions). Off the main thread.
    func loadSessions() -> [SessionLog]
    func save(_ sessions: SessionLog)
    /// A game is deleted: its sessions go (Undo saves them again).
    func deleteSessions(gameID: String)
    /// A question's photo that is on this device.
    func photo(_ id: String) -> Data?
    func keep(_ photo: QuestionPhoto)
    /// The first page `pixelWidth` pixels wide (scale 1), rendered off the main thread.
    func cover(for url: URL, pixelWidth: Int) async -> UIImage?
    /// The server's small picture of a book whose PDF isn't on this device, once kept.
    func smallCover(fileName: String) async -> UIImage?
    func keepSmallCover(_ jpeg: Data, fileName: String) async
}

struct FileLibraryStorage: LibraryStorage {
    func loadIndex() -> LibraryIndex { Library.loadIndex() }
    func save(_ index: LibraryIndex) { Library.save(index) }
    func reset() -> LibraryIndex {
        CoverCache.removeAll()
        return Library.reset()
    }
    func url(for fileName: String) -> URL { Library.url(for: fileName) }
    func importPDF(from picked: URL) throws -> URL { try Library.importPDF(from: picked) }
    func adopt(fileName: String) -> String { Library.adopt(fileName) }
    func discardInboxCopy(_ url: URL) { Library.discardInboxCopy(url) }
    func load(_ game: LibraryEntry) -> LoadedRulebook? { Library.load(game, url: Library.url(for:), joined: Library.joinedFolder) }
    func sampleRulebook() throws -> URL { try Library.sampleRulebook() }
    func sampleExpansion() throws -> URL { try Library.sampleExpansion() }
    func title(of url: URL) -> String { Library.title(of: url) }
    func loadSessions() -> [SessionLog] { Library.loadSessions() }
    func save(_ sessions: SessionLog) { Library.save(sessions) }
    func deleteSessions(gameID: String) { Library.deleteSessions(gameID: gameID) }
    func photo(_ id: String) -> Data? { Library.photo(id) }
    func keep(_ photo: QuestionPhoto) { Library.keep(photo) }

    func hasFile(_ fileName: String) -> Bool { FileManager.default.fileExists(atPath: Library.url(for: fileName).path) }
    func store(_ data: Data, as fileName: String) -> Bool { Library.store(data, as: fileName) }
    func loadSync() -> LibrarySync? { Library.loadSync() }
    func save(_ sync: LibrarySync?) { Library.save(sync) }
    func setAside(account: String) { Library.setAside(account: account) }
    func bringBack(account: String) -> Bool { Library.bringBack(account: account) }

    func replace(fileName: String, with data: Data) { Library.replaceFile(named: fileName, with: data) }

    func delete(fileName: String) async {
        Library.deleteFile(named: fileName)
        await CoverCache.shared.remove(fileName: fileName)
    }

    func moveToPending(fileName: String) { Library.moveToPending(fileName) }
    func restoreFromPending(fileNames: [String]) -> Bool { Library.restoreFromPending(fileNames) }

    func purgePending() async {
        for name in Library.purgePending() { await CoverCache.shared.remove(fileName: name) }
    }

    func cover(for url: URL, pixelWidth: Int) async -> UIImage? {
        await CoverCache.shared.cover(for: url, pixelWidth: pixelWidth)
    }

    func smallCover(fileName: String) async -> UIImage? { await CoverCache.shared.small(fileName: fileName) }
    func keepSmallCover(_ jpeg: Data, fileName: String) async { await CoverCache.shared.keepSmall(jpeg, fileName: fileName) }
}
