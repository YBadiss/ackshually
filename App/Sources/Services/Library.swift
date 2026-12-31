import Foundation
import PDFKit
import CryptoKit
import AckshuallyCore

/// The document a game's viewer shows and asks about: its books in play joined into one PDF (one book: that
/// PDF), with one PDFDocument for the viewer, one QuoteMatcher (own PDFDocument, so matching can run off the
/// main thread), the bytes sent to the provider and the page map back to (book, page). Built off the main
/// thread (`Library.load`); immutable afterwards.
final class LoadedRulebook: @unchecked Sendable {
    /// What the game shows as its title (the viewer bar, the prompt's game name).
    let title: String
    let data: Data
    let pdf: PDFDocument
    let matcher: QuoteMatcher
    /// Books in the document, their page ranges, and the add-ons left out.
    let contents: RulebookContents
    /// The rulebook files in play, in order: two documents with the same files are the same set.
    let fileNames: [String]
    /// The books in play, each on its own: what the server's engine is sent (it joins them itself, the same way,
    /// so its page numbers are this document's).
    let sources: [RulebookSource]
    /// What this document was built from (`Library.signature`): a game whose books, ticks or names changed
    /// since needs a new one.
    let signature: String
    /// The generated "Power Plant Rush" fixture alone: the only document the scripted demo answer fits.
    var isSample: Bool { fileNames == [Library.sampleFileName] }

    /// `sources`: the books in play, in order (nil: `data` is the one book).
    init?(title: String, data: Data, contents: RulebookContents, fileNames: [String], signature: String = "",
          sources: [RulebookSource]? = nil) {
        guard let pdf = PDFDocument(data: data), let matcherDoc = PDFDocument(data: data) else { return nil }
        self.sources = sources ?? [RulebookSource(title: contents.parts.first?.title ?? title, role: .core, pdf: data)]
        self.signature = signature
        self.title = title
        self.data = data
        self.pdf = pdf
        self.matcher = QuoteMatcher(document: matcherDoc)
        self.contents = contents
        self.fileNames = fileNames
    }

    /// One PDF on its own (launch arguments, fixtures): titled from the file.
    convenience init?(url: URL) {
        guard let data = try? Data(contentsOf: url), let doc = PDFDocument(data: data) else { return nil }
        let t = (doc.documentAttributes?[PDFDocumentAttribute.titleAttribute] as? String)?.trimmingCharacters(in: .whitespaces)
        let title = Self.prettyTitle(from: url, pdfTitle: t)
        self.init(title: title, data: data, contents: RulebookContents(gameTitle: title, books: [(title, .core, doc.pageCount)]),
                  fileNames: [url.lastPathComponent], signature: url.lastPathComponent)
    }

    static func prettyTitle(from url: URL, pdfTitle: String?) -> String {
        let base = url.deletingPathExtension().lastPathComponent
            .replacingOccurrences(of: "-", with: " ").replacingOccurrences(of: "_", with: " ")
        let name = base.prefix(1).uppercased() + base.dropFirst()
        if let t = pdfTitle, !t.isEmpty, t.count < 40, !t.lowercased().hasPrefix("microsoft") { return t }
        // Only when the list is rebuilt from the files: a fingerprint says nothing.
        if BookFile.fingerprint(of: url.lastPathComponent) != nil {
            return String(localized: "Rulebook", comment: "Title of a rulebook whose name is unknown")
        }
        return name
    }
}

/// Files behind My Games (S1): imported PDFs are copied into Application Support/Rulebooks so
/// they survive relaunch, and `library.json` next to them lists the games and their books (`LibraryIndex`,
/// in Core). Joined documents for games with several books in play are cached in Caches/Joined.
enum Library {
    static let sampleFileName = "power-plant-rush.pdf"
    /// M2 remembered only the last rulebook; read once to migrate it into the index.
    private static let legacyLastKey = "lastRulebookPath"

    /// Created once, on first use (it used to be re-created on every access).
    static let folder: URL = {
        let u = URL.applicationSupportDirectory.appending(path: "Rulebooks", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()

    static let joinedFolder: URL = {
        let u = URL.cachesDirectory.appending(path: "Joined", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }()

    static var indexURL: URL { folder.appending(path: "library.json") }

    static func url(for fileName: String) -> URL { folder.appending(path: fileName) }

    /// Copies a file picked with the importer (security-scoped) into `folder`. A name already taken (by this
    /// game or another one) gets a number ("rules 2.pdf"): a file belongs to one game.
    static func importPDF(from picked: URL, into folder: URL = folder) throws -> URL {
        let scoped = picked.startAccessingSecurityScopedResource()
        defer { if scoped { picked.stopAccessingSecurityScopedResource() } }
        let dest = uniqueURL(for: picked.lastPathComponent, in: folder)
        try FileManager.default.copyItem(at: picked, to: dest)
        return dest
    }

    /// Where iOS puts a copy of a file shared from Mail, Safari, Messages or AirDrop before handing it over
    /// (Files opens in place instead, with a security-scoped URL to the original).
    static let inboxFolder = URL.documentsDirectory.appending(path: "Inbox", directoryHint: .isDirectory)

    /// A shared file has been copied into the library (or refused): its copy in `inbox`, if it is one, is
    /// deleted, and the folder with it once empty. Anything outside `inbox` (a file opened in place) is left alone.
    static func discardInboxCopy(_ url: URL, inbox: URL = inboxFolder) {
        let dir = inbox.resolvingSymlinksInPath().path + "/"
        guard url.isFileURL, url.resolvingSymlinksInPath().path.hasPrefix(dir) else { return }
        let fm = FileManager.default
        try? fm.removeItem(at: url)
        if (try? fm.contentsOfDirectory(atPath: inbox.path))?.isEmpty == true { try? fm.removeItem(at: inbox) }
    }

    static func uniqueURL(for name: String, in folder: URL) -> URL {
        let base = (name as NSString).deletingPathExtension
        let ext = (name as NSString).pathExtension
        var candidate = folder.appending(path: name)
        var n = 2
        while FileManager.default.fileExists(atPath: candidate.path) {
            candidate = folder.appending(path: ext.isEmpty ? "\(base) \(n)" : "\(base) \(n).\(ext)")
            n += 1
        }
        return candidate
    }

    static func sampleRulebook() throws -> URL {
        let u = folder.appending(path: sampleFileName)
        if !FileManager.default.fileExists(atPath: u.path) { try FixtureRulebook.write(to: u) }
        return u
    }

    /// The sample's made-up Solar Expansion (`-seedSampleSet YES`).
    static func sampleExpansion() throws -> URL {
        let u = folder.appending(path: sampleExpansionFileName)
        if !FileManager.default.fileExists(atPath: u.path) { try FixtureRulebook.write(to: u, pages: FixtureRulebook.expansionPages) }
        return u
    }

    static let sampleExpansionFileName = "solar-expansion.pdf"
    /// Generated here, so never the same bytes on two devices: they keep their names (`BookFile`).
    static let localFiles: Set<String> = [sampleFileName, sampleExpansionFileName]

    /// Add: a picked file takes its name in the library, its fingerprint. The same PDF already there (in another game):
    /// that file is the one. Returns the name it has now (the same one if it can't be read).
    static func adopt(_ fileName: String, in folder: URL = folder) -> String {
        let from = folder.appending(path: fileName)
        guard let id = try? BookFile.fingerprint(ofFileAt: from) else { return fileName }
        let name = BookFile.name(fingerprint: id), to = folder.appending(path: name)
        guard name != fileName else { return name }
        let fm = FileManager.default
        do {
            if fm.fileExists(atPath: to.path) { try fm.removeItem(at: from) } else { try fm.moveItem(at: from, to: to) }
            return name
        } catch {
            return fileName
        }
    }

    /// The OCR'd copy (#56) takes the book's place, only while the book is still in the library (not removed
    /// meanwhile). Atomic: a reader sees the old or the new file.
    static func replaceFile(named fileName: String, with data: Data, in folder: URL = folder) {
        let u = folder.appending(path: fileName)
        guard FileManager.default.fileExists(atPath: u.path), PDFDocument(data: data) != nil else { return }
        try? data.write(to: u, options: .atomic)
    }

    /// A synced book's PDF, downloaded.
    static func store(_ data: Data, as fileName: String, in folder: URL = folder) -> Bool {
        guard PDFDocument(data: data) != nil else { return false }
        return (try? data.write(to: folder.appending(path: fileName), options: .atomic)) != nil
    }

    static func deleteFile(named fileName: String) {
        try? FileManager.default.removeItem(at: url(for: fileName))
    }

    // MARK: Pending deletion (undo)

    /// Deleted games' and removed books' PDFs wait here, inside the library folder, until the app goes to the
    /// background or launches again, so a delete can be undone. Not a PDF, so an index rebuild skips it.
    static let pendingDeletionFolderName = "Pending Deletion"

    static func pendingFolder(in folder: URL) -> URL {
        folder.appending(path: pendingDeletionFolderName, directoryHint: .isDirectory)
    }

    /// Moves a copy out of the library into the pending folder (replacing an older pending file of that name).
    static func moveToPending(_ fileName: String, in folder: URL = folder) {
        let pending = pendingFolder(in: folder)
        try? FileManager.default.createDirectory(at: pending, withIntermediateDirectories: true)
        let dest = pending.appending(path: fileName)
        try? FileManager.default.removeItem(at: dest)
        try? FileManager.default.moveItem(at: folder.appending(path: fileName), to: dest)
    }

    /// Moves the files back, all or none: false when a name has been taken again in the library (a new import), unless
    /// the name is a fingerprint: then the same book was added again, and that file serves both.
    /// A file that isn't pending (it was already missing) doesn't block the undo; the index prunes it on launch.
    static func restoreFromPending(_ fileNames: [String], in folder: URL = folder) -> Bool {
        let fm = FileManager.default
        let pending = pendingFolder(in: folder)
        let back = fileNames.filter { fm.fileExists(atPath: pending.appending(path: $0).path) }
        func taken(_ name: String) -> Bool { fm.fileExists(atPath: folder.appending(path: name).path) }
        guard back.allSatisfy({ !taken($0) || BookFile.fingerprint(of: $0) != nil }) else { return false }
        for name in back where taken(name) { try? fm.removeItem(at: pending.appending(path: name)) }
        for name in back where !taken(name) { try? fm.moveItem(at: pending.appending(path: name), to: folder.appending(path: name)) }
        return true
    }

    /// Deletes every pending file; returns their names (for their cached covers).
    @discardableResult
    static func purgePending(in folder: URL = folder) -> [String] {
        let pending = pendingFolder(in: folder)
        let names = (try? FileManager.default.contentsOfDirectory(atPath: pending.path)) ?? []
        for name in names { try? FileManager.default.removeItem(at: pending.appending(path: name)) }
        return names
    }

    // MARK: Opening a game

    /// The document for `game`'s books in play. One book: its PDF as is. Several: joined once and kept in
    /// `joined` (the joined bytes differ on every join, and the prompt cache only hits on identical bytes),
    /// keyed by the files and their modification dates. Slow the first time (~2–3 s): call off the main thread.
    static func load(_ game: LibraryEntry, url: (String) -> URL, joined: URL) -> LoadedRulebook? {
        let books = game.booksInPlay
        guard !books.isEmpty else { return nil }
        let names = books.map(\.fileName)
        let notInPlay = game.notInPlay.map(\.title)
        var sources: [RulebookSource] = []
        for b in books {
            guard let d = try? Data(contentsOf: url(b.fileName)) else { return nil }
            sources.append(RulebookSource(title: b.title, role: b.role, pdf: d, id: BookFile.fingerprint(of: b.fileName)))
        }
        guard sources.count > 1 else {
            guard let doc = PDFDocument(data: sources[0].pdf) else { return nil }
            let contents = RulebookContents(gameTitle: game.title, books: [(books[0].title, .core, doc.pageCount)], notInPlay: notInPlay)
            return LoadedRulebook(title: game.title, data: sources[0].pdf, contents: contents, fileNames: names,
                                  signature: signature(of: game), sources: sources)
        }
        let cached = joined.appending(path: joinedKey(books, url: url) + ".pdf")
        if let data = try? Data(contentsOf: cached), let doc = PDFDocument(data: data) {
            let counts = sources.compactMap { PDFDocument(data: $0.pdf)?.pageCount }
            if counts.count == sources.count, counts.reduce(0, +) == doc.pageCount {
                let contents = RulebookContents(gameTitle: game.title,
                                                books: zip(books, counts).map { ($0.title, $0.role, $1) }, notInPlay: notInPlay)
                return LoadedRulebook(title: game.title, data: data, contents: contents, fileNames: names,
                                      signature: signature(of: game), sources: sources)
            }
        }
        guard let j = RulebookJoiner.join(sources, gameTitle: game.title, notInPlay: notInPlay) else { return nil }
        try? j.pdf.write(to: cached, options: .atomic)
        pruneJoined(in: joined, keep: 8)
        return LoadedRulebook(title: game.title, data: j.pdf, contents: j.contents, fileNames: names,
                              signature: signature(of: game), sources: sources)
    }

    /// Everything a loaded document depends on: the game's title, its books in play (file, title, role) in
    /// order, and the titles of the add-ons left out.
    static func signature(of game: LibraryEntry) -> String {
        ([game.title] + game.booksInPlay.map { "\($0.fileName)|\($0.title)|\($0.role.rawValue)" } + ["not in play"]
            + game.notInPlay.map(\.title)).joined(separator: "\n")
    }

    /// Same files (and versions of them) in the same order → same key. Titles and roles aren't part of it:
    /// they only change the contents, which are rebuilt on every load.
    static func joinedKey(_ books: [LibraryBook], url: (String) -> URL) -> String {
        let parts = books.map { b -> String in
            let v = (try? url(b.fileName).resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey]))
            return "\(b.fileName)|\(v?.fileSize ?? 0)|\(v?.contentModificationDate?.timeIntervalSince1970 ?? 0)"
        }
        let digest = SHA256.hash(data: Data(parts.joined(separator: "\n").utf8))
        return digest.prefix(12).map { String(format: "%02x", $0) }.joined()
    }

    /// Keeps the `keep` most recently written joined documents.
    private static func pruneJoined(in folder: URL, keep: Int) {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        let dated = files.map { f in (f, (try? f.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast) }
        for (f, _) in dated.sorted(by: { $0.1 > $1.1 }).dropFirst(keep) { try? FileManager.default.removeItem(at: f) }
    }

    // MARK: Sessions (S12)

    /// One JSON file per game (`SessionLog`), next to the index. Not a PDF, so an index rebuild skips it.
    static func sessionsFolder(in folder: URL) -> URL { folder.appending(path: "Sessions", directoryHint: .isDirectory) }

    /// The log's file is named after the game's id (the sample's is a file name), with path separators replaced.
    static func sessionsURL(gameID: String, in folder: URL = folder) -> URL {
        let safe = gameID.replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: ":", with: "_")
        return sessionsFolder(in: folder).appending(path: safe + ".json")
    }

    /// Every readable log; an unreadable one is skipped (and kept on disk, so nothing is lost by a bad decode).
    static func loadSessions(in folder: URL = folder) -> [SessionLog] {
        let dir = sessionsFolder(in: folder)
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        return files.filter { $0.pathExtension == "json" }.compactMap { try? SessionLog(data: Data(contentsOf: $0)) }
    }

    static func save(_ log: SessionLog, in folder: URL = folder) {
        try? FileManager.default.createDirectory(at: sessionsFolder(in: folder), withIntermediateDirectories: true)
        try? log.data().write(to: sessionsURL(gameID: log.gameID, in: folder), options: .atomic)
    }

    static func deleteSessions(gameID: String, in folder: URL = folder) {
        try? FileManager.default.removeItem(at: sessionsURL(gameID: gameID, in: folder))
    }

    // MARK: Photos (#192)

    /// In the library's folder, so they go, or are put away, with it.
    private static func photoURL(_ id: String, in folder: URL) -> URL {
        folder.appending(path: "Photos", directoryHint: .isDirectory).appending(path: id + ".jpg")
    }

    static func photo(_ id: String, in folder: URL = folder) -> Data? { try? Data(contentsOf: photoURL(id, in: folder)) }

    static func keep(_ photo: QuestionPhoto, in folder: URL = folder) {
        let url = photoURL(photo.id, in: folder)
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? photo.jpeg?.write(to: url, options: .atomic)
    }

    // MARK: Sync (#141)

    static func syncURL(in folder: URL) -> URL { folder.appending(path: "sync.json") }

    /// Unreadable: as if never synced, so everything is compared with the server again.
    static func loadSync(in folder: URL = folder) -> LibrarySync? {
        (try? Data(contentsOf: syncURL(in: folder))).flatMap { try? LibrarySync(data: $0) }
    }

    static func save(_ sync: LibrarySync?, in folder: URL = folder) {
        guard let sync else { try? FileManager.default.removeItem(at: syncURL(in: folder)); return }
        try? sync.data().write(to: syncURL(in: folder), options: .atomic)
    }

    /// Next to the library folder, one per account.
    private static func asideFolder(_ account: String, of folder: URL) -> URL {
        folder.deletingLastPathComponent().appending(path: "\(folder.lastPathComponent) Set Aside/\(account)", directoryHint: .isDirectory)
    }

    static func setAside(account: String, in folder: URL = folder) {
        let fm = FileManager.default, aside = asideFolder(account, of: folder)
        try? fm.createDirectory(at: aside.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? fm.removeItem(at: aside)
        try? fm.moveItem(at: folder, to: aside)
        try? fm.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    /// The library on the device is empty, or given up by the caller.
    static func bringBack(account: String, in folder: URL = folder) -> Bool {
        let fm = FileManager.default, aside = asideFolder(account, of: folder)
        guard fm.fileExists(atPath: aside.path) else { return false }
        try? fm.removeItem(at: folder)
        return (try? fm.moveItem(at: aside, to: folder)) != nil
    }

    // MARK: Index

    /// The saved index (games from before several books load as one core book each), minus books whose
    /// file is gone, unless they may be in the account: those are downloaded when needed. On the first launch after M2 (no index yet, or an unreadable one) it is rebuilt from
    /// the PDFs already in the folder.
    static func loadIndex() -> LibraryIndex {
        var index: LibraryIndex
        if let saved = try? LibraryIndex.load(from: indexURL) {
            index = saved
        } else if FileManager.default.fileExists(atPath: syncURL(in: folder).path) {
            // Lost or unreadable: the next sync brings the games back.
            index = LibraryIndex()
        } else {
            index = migratedIndex()
        }
        index.prune { BookFile.fingerprint(of: $0) != nil || FileManager.default.fileExists(atPath: url(for: $0).path) }
        save(index)
        index = LibraryConverter(folder: folder).run(index)
        return index
    }

    static func save(_ index: LibraryIndex) {
        try? index.save(to: indexURL)
    }

    /// Empties My Games: the index, every imported copy and every joined document (`-emptyLibrary YES`).
    static func reset() -> LibraryIndex {
        for dir in [folder, joinedFolder] {
            let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
            for f in files { try? FileManager.default.removeItem(at: f) }
        }
        let empty = LibraryIndex()
        save(empty)
        return empty
    }

    /// Title shown in My Games and the viewer bar (same rule as `LoadedRulebook.prettyTitle`).
    static func title(of url: URL) -> String {
        let t = (PDFDocument(url: url)?.documentAttributes?[PDFDocumentAttribute.titleAttribute] as? String)?
            .trimmingCharacters(in: .whitespaces)
        return LoadedRulebook.prettyTitle(from: url, pdfTitle: t)
    }

    /// Every PDF already imported becomes a game; the M2 "last rulebook" is the most recent.
    /// The sample only counts if it was the last one opened (launch arguments also write it here).
    private static func migratedIndex() -> LibraryIndex {
        let d = UserDefaults.standard
        let last = d.string(forKey: legacyLastKey).map { URL(fileURLWithPath: $0).lastPathComponent }
        d.removeObject(forKey: legacyLastKey)
        let files = (try? FileManager.default.contentsOfDirectory(
            at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        var index = LibraryIndex()
        for f in files where f.pathExtension.lowercased() == "pdf" {
            let name = f.lastPathComponent
            if name == sampleFileName, name != last { continue }
            let modified = (try? f.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .now
            index.record(fileName: name, title: title(of: f), at: name == last ? .now : modified)
        }
        return index
    }
}
