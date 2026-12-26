import Foundation
import AckshuallyCore

/// Converts the library's names once (`LibraryConversion`), on the first launch of a build that has it. The new index
/// is written last, in one go: until then the old one and every file it names are untouched, so an interruption or a
/// check that fails leaves the library as it was, and the next launch tries again. The index and sessions from before
/// stay in `Before Ids`; a PDF is never copied nor deleted, only given its new name.
struct LibraryConverter {
    let folder: URL
    /// Unit tests: stops after a step, as if the app had been killed there.
    var stopAfter: Step?

    enum Step: CaseIterable { case planned, backedUp, linked, sessionsWritten, indexWritten }
    enum Failure: Error { case stopped, sessionsDiffer, indexDiffers, fileDiffers(String) }

    static let backupFolderName = "Before Ids"
    private var planURL: URL { folder.appending(path: "conversion.json") }
    private var indexURL: URL { folder.appending(path: "library.json") }
    private var backup: URL { folder.appending(path: Self.backupFolderName, directoryHint: .isDirectory) }
    private var fm: FileManager { .default }

    /// `index`: as loaded, without the books whose file is gone. Returns the one to use: converted, or the same.
    func run(_ index: LibraryIndex) -> LibraryIndex {
        do {
            return try convert(index)
        } catch {
            print("Library conversion put off: \(error)")
            return index
        }
    }

    private func convert(_ index: LibraryIndex) throws -> LibraryIndex {
        var plan = (try? JSONDecoder().decode(LibraryConversion.self, from: Data(contentsOf: planURL))) ?? LibraryConversion()
        let games = LibraryConversion.pending(in: index, local: Library.localFiles)
        guard !games.isEmpty else {
            // Nothing to do, or killed before the old names were removed.
            if fm.fileExists(atPath: planURL.path) { removeOldNames(plan, index: index) }
            return index
        }
        // The names first, so that trying again gives the same ones.
        try plan.plan(games) { try BookFile.fingerprint(ofFileAt: url($0)) }
        try JSONEncoder().encode(plan).write(to: planURL, options: .atomic)
        try done(.planned)
        try backUp(index)
        try done(.backedUp)
        for (old, new) in plan.books { try link(old, new, index: index) }
        try done(.linked)

        let byID = Dictionary(games.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        for log in Library.loadSessions(in: folder) {
            guard let game = byID[log.gameID] else { continue }
            let new = plan.convert(log, of: game)
            try new.data().write(to: Library.sessionsURL(gameID: new.gameID, in: folder), options: .atomic)
            guard try SessionLog(data: Data(contentsOf: Library.sessionsURL(gameID: new.gameID, in: folder))) == new,
                  same(log, new) else { throw Failure.sessionsDiffer }
        }
        try done(.sessionsWritten)

        let converted = plan.convert(index, only: Set(byID.keys))
        let data = try converted.data()
        guard try LibraryIndex(data: data) == converted, converted.entries.count == index.entries.count,
              Set(plan.books.values).intersection(converted.fileNames).allSatisfy({ fm.fileExists(atPath: url($0).path) }) else { throw Failure.indexDiffers }
        try data.write(to: indexURL, options: .atomic)
        try done(.indexWritten)
        removeOldNames(plan, index: converted)
        return converted
    }

    private func url(_ name: String) -> URL { folder.appending(path: name) }

    private func done(_ step: Step) throws { if stopAfter == step { throw Failure.stopped } }

    /// Everything but the names is as it was.
    private func same(_ a: SessionLog, _ b: SessionLog) -> Bool {
        a.sessions.count == b.sessions.count && zip(a.sessions, b.sessions).allSatisfy { x, y in
            x.id == y.id && x.started == y.started && x.ended == y.ended && x.language == y.language && x.turns.count == y.turns.count
                && zip(x.turns, y.turns).allSatisfy { p, q in
                    var q = q
                    q.books = p.books
                    return p == q
                }
        }
    }

    /// The index and sessions as they were, once: a second try mustn't replace them.
    private func backUp(_ index: LibraryIndex) throws {
        guard !fm.fileExists(atPath: backup.path) else { return }
        let tmp = folder.appending(path: Self.backupFolderName + ".tmp", directoryHint: .isDirectory)
        try? fm.removeItem(at: tmp)
        try fm.createDirectory(at: tmp, withIntermediateDirectories: true)
        try index.data().write(to: tmp.appending(path: "library.json"))
        let sessions = Library.sessionsFolder(in: folder)
        if fm.fileExists(atPath: sessions.path) { try fm.copyItem(at: sessions, to: tmp.appending(path: sessions.lastPathComponent)) }
        try fm.moveItem(at: tmp, to: backup)
    }

    /// The file gets its new name and keeps the old one for now: a second name for the same bytes, no copy.
    private func link(_ old: String, _ new: String, index: LibraryIndex) throws {
        // Planned before, and its book removed since.
        guard fm.fileExists(atPath: url(old).path) else { return }
        // Added since under its fingerprint, or the same PDF in another game: that file serves both.
        if index.fileNames.contains(new) || isSameFile(old, new) { return }
        if fm.fileExists(atPath: url(new).path) {
            // Left by an earlier try, with the bytes from before an OCR'd copy; or the same PDF under two old names.
            if try BookFile.fingerprint(ofFileAt: url(new)) == BookFile.fingerprint(ofFileAt: url(old)) { return }
            try fm.removeItem(at: url(new))
        }
        do { try fm.linkItem(at: url(old), to: url(new)) } catch { try fm.copyItem(at: url(old), to: url(new)) }
        guard size(old) == size(new) else { throw Failure.fileDiffers(old) }
    }

    private func isSameFile(_ a: String, _ b: String) -> Bool {
        func id(_ n: String) -> UInt64? { (try? fm.attributesOfItem(atPath: url(n).path)[.systemFileNumber] as? UInt64) ?? nil }
        return id(a) != nil && id(a) == id(b)
    }

    private func size(_ name: String) -> Int? { (try? fm.attributesOfItem(atPath: url(name).path)[.size] as? Int) ?? nil }

    private func removeOldNames(_ plan: LibraryConversion, index: LibraryIndex) {
        let used = Set(index.fileNames)
        for (old, new) in plan.books where !used.contains(old) && fm.fileExists(atPath: url(new).path) { try? fm.removeItem(at: url(old)) }
        for (old, new) in plan.games where fm.fileExists(atPath: Library.sessionsURL(gameID: new, in: folder).path) {
            Library.deleteSessions(gameID: old, in: folder)
        }
        try? fm.removeItem(at: planURL)
    }
}
