import UIKit
import Synchronization
import AckshuallyCore

/// A library in a throwaway folder; the index and the sessions live only in memory.
final class InMemoryLibraryStorage: LibraryStorage {
    private let index: Mutex<LibraryIndex>
    private let sessions = Mutex<[String: SessionLog]>([:])
    private let sync = Mutex<LibrarySync?>(nil)
    private let aside = Mutex<[String: (LibraryIndex, [String: SessionLog], LibrarySync?)]>([:])
    private let smallCovers = Mutex<[String: Data]>([:])
    let folder: URL

    init(index: LibraryIndex = LibraryIndex(),
         folder: URL = FileManager.default.temporaryDirectory.appending(path: "preview-library", directoryHint: .isDirectory)) {
        self.index = Mutex(index)
        self.folder = folder
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    func loadIndex() -> LibraryIndex { index.withLock { $0 } }
    func save(_ i: LibraryIndex) { index.withLock { $0 = i } }
    func reset() -> LibraryIndex {
        sessions.withLock { $0 = [:] }
        smallCovers.withLock { $0 = [:] }
        save(nil)
        return index.withLock { $0 = LibraryIndex(); return $0 }
    }
    func url(for fileName: String) -> URL { folder.appending(path: fileName) }
    func title(of url: URL) -> String { LoadedRulebook.prettyTitle(from: url, pdfTitle: nil) }
    func replace(fileName: String, with data: Data) { Library.replaceFile(named: fileName, with: data, in: folder) }
    func delete(fileName: String) async { try? FileManager.default.removeItem(at: url(for: fileName)) }
    func moveToPending(fileName: String) { Library.moveToPending(fileName, in: folder) }
    func restoreFromPending(fileNames: [String]) -> Bool { Library.restoreFromPending(fileNames, in: folder) }
    func purgePending() async { Library.purgePending(in: folder) }
    func cover(for url: URL, pixelWidth: Int) async -> UIImage? { nil }
    func smallCover(fileName: String) async -> UIImage? { smallCovers.withLock { $0[fileName] }.flatMap(UIImage.init(data:)) }
    func keepSmallCover(_ jpeg: Data, fileName: String) async { smallCovers.withLock { $0[fileName] = jpeg } }
    func loadSessions() -> [SessionLog] { sessions.withLock { Array($0.values) } }
    func save(_ log: SessionLog) { sessions.withLock { $0[log.gameID] = log } }
    func photo(_ id: String) -> Data? { Library.photo(id, in: folder) }
    func keep(_ photo: QuestionPhoto) { Library.keep(photo, in: folder) }
    func deleteSessions(gameID: String) { _ = sessions.withLock { $0.removeValue(forKey: gameID) } }

    func hasFile(_ fileName: String) -> Bool { FileManager.default.fileExists(atPath: url(for: fileName).path) }
    func store(_ data: Data, as fileName: String) -> Bool { Library.store(data, as: fileName, in: folder) }
    func loadSync() -> LibrarySync? { sync.withLock { $0 } }
    func save(_ s: LibrarySync?) { sync.withLock { $0 = s } }

    func setAside(account: String) {
        let put = (index.withLock { $0 }, sessions.withLock { $0 }, sync.withLock { $0 })
        aside.withLock { $0[account] = put }
        _ = reset()
    }

    func bringBack(account: String) -> Bool {
        guard let (i, s, y) = aside.withLock({ $0.removeValue(forKey: account) }) else { return false }
        save(i)
        sessions.withLock { $0 = s }
        save(y)
        return true
    }

    func importPDF(from picked: URL) throws -> URL { try Library.importPDF(from: picked, into: folder) }

    func adopt(fileName: String) -> String { Library.adopt(fileName, in: folder) }

    /// Stands in for `Documents/Inbox` (shared files, #55); tests put "shared" files here.
    var inbox: URL { folder.appending(path: "Inbox", directoryHint: .isDirectory) }
    func discardInboxCopy(_ url: URL) { Library.discardInboxCopy(url, inbox: inbox) }

    func load(_ game: LibraryEntry) -> LoadedRulebook? {
        let joined = folder.appending(path: "Joined", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: joined, withIntermediateDirectories: true)
        return Library.load(game, url: url(for:), joined: joined)
    }

    /// The made-up Solar Expansion (S13 previews and tests), written into the folder on first use.
    func sampleExpansion() throws -> URL {
        let u = url(for: Library.sampleExpansionFileName)
        if !FileManager.default.fileExists(atPath: u.path) { try FixtureRulebook.write(to: u, pages: FixtureRulebook.expansionPages) }
        return u
    }

    func sampleRulebook() throws -> URL {
        let u = url(for: Library.sampleFileName)
        if !FileManager.default.fileExists(atPath: u.path) { try FixtureRulebook.write(to: u) }
        return u
    }
}
