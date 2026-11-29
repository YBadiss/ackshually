import Foundation
import Observation
import AckshuallyCore

/// Find Online (#57, S15): the query ("Root with Riverfolk and Underworld"), the rows as they stream in (ticked when
/// official and current), and Add N, which has the server download each ticked row; then the books go to the
/// review (S14) through `finished`. Only ticked rows are downloaded, one request each.
@MainActor
@Observable
final class FindOnlineModel {
    enum Phase: Equatable {
        case idle
        /// "Searching leder games root rules…" / "Reading ledergames.com…".
        case searching(String)
        case done
        case failed(String)
        case downloading
    }

    enum Download: Equatable {
        case none
        case waiting
        /// 0…1.
        case loading(Double)
        case done
        case failed(String, openInBrowser: Bool)
    }

    struct Row: Identifiable, Equatable {
        var book: FoundRulebook
        var isTicked: Bool
        var download: Download = .none
        var id: String { book.id }
    }

    var query: String
    /// The game page this search started from (its game pre-filled); nil from My Games.
    let gameID: String?
    private(set) var phase: Phase = .idle
    private(set) var rows: [Row] = []
    /// Every ticked row is downloaded: the books for the review, and the game's name.
    private(set) var finished: (files: [FoundFile], game: String)?

    @ObservationIgnored private let finder: any RulebookFinding
    @ObservationIgnored private var task: Task<Void, Never>?
    /// Downloads in flight at once.
    static let parallelDownloads = 2

    init(finder: any RulebookFinding, query: String = "", gameID: String? = nil) {
        self.finder = finder
        self.query = query
        self.gameID = gameID
    }

    /// Previews and layout tests: a screen in a given state, no search running.
    init(finder: any RulebookFinding = ScriptedFinder(), query: String, phase: Phase, rows: [Row]) {
        self.finder = finder
        self.query = query
        self.gameID = nil
        self.phase = phase
        self.rows = rows
    }

    var isAvailable: Bool { finder.isAvailable }
    var isSearching: Bool { if case .searching = phase { true } else { false } }
    var isDownloading: Bool { phase == .downloading }
    var canSearch: Bool { !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !isDownloading }

    /// Ticked rows the server can download.
    var ticked: [Row] { rows.filter { $0.isTicked && $0.book.downloadable } }
    var canAdd: Bool { !ticked.isEmpty && !isSearching && !isDownloading }

    /// The game the books go under: the search's name for it ("Root"), else the query.
    var gameName: String {
        rows.lazy.compactMap(\.book.game).first ?? query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    func search() {
        guard canSearch else { return }
        task?.cancel()
        rows = []
        finished = nil
        phase = .searching("")
        let stream = finder.search(query.trimmingCharacters(in: .whitespacesAndNewlines))
        task = Task { [weak self] in
            do {
                for try await event in stream {
                    guard let self, !Task.isCancelled else { return }
                    switch event {
                    case .searching(let q): self.phase = .searching(q)
                    case .reading(let host): self.phase = .searching(host)
                    case .found(let book):
                        if !self.rows.contains(where: { $0.id == book.id }) { self.rows.append(Row(book: book, isTicked: book.isSuggested)) }
                    case .done: self.phase = .done
                    }
                }
                if let self, self.isSearching { self.phase = .done }
            } catch {
                guard let self, !Task.isCancelled else { return }
                self.phase = .failed(Self.message(for: error))
            }
        }
    }

    func toggle(_ id: String) {
        guard !isDownloading, let i = rows.firstIndex(where: { $0.id == id }), rows[i].book.downloadable else { return }
        rows[i].isTicked.toggle()
        if case .failed = rows[i].download { rows[i].download = .none }
    }

    /// Add N: downloads the ticked rows not downloaded yet. When all of them are in, `finished` is set; a row that
    /// failed shows why and is unticked, and Add (again) goes on with the others.
    func add() {
        guard canAdd else { return }
        task?.cancel()
        phase = .downloading
        let game = gameName
        let pending = ticked.filter { $0.download != .done }.map(\.book)
        for b in pending { set(b.id, .waiting) }
        task = Task { [weak self, finder] in
            await withTaskGroup(of: Void.self) { group in
                var queue = pending[...]
                for _ in 0..<Self.parallelDownloads {
                    if let book = queue.popFirst() { group.addTask { await self?.download(book, game: game, finder: finder) } }
                }
                while await group.next() != nil {
                    if let book = queue.popFirst() { group.addTask { await self?.download(book, game: game, finder: finder) } }
                }
            }
            self?.downloadsEnded(game: game, tried: Set(pending.map(\.id)))
        }
    }

    private func download(_ book: FoundRulebook, game: String, finder: any RulebookFinding) async {
        let id = book.id
        do {
            let fetched = try await finder.fetch(book, game: game) { [weak self] f in Task { @MainActor in self?.progress(id, f) } }
            let url = try Self.write(fetched.data, title: book.title)
            files[id] = FoundFile(url: url, title: book.title, role: book.role, sourceDomain: book.sourceDomain)
            set(id, .done)
        } catch is CancellationError {
            set(id, .none)
        } catch let e as FindError {
            set(id, .failed(e.message, openInBrowser: e.openInBrowser))
        } catch {
            set(id, .failed(Self.message(for: error), openInBrowser: false))
        }
    }

    @ObservationIgnored private var files: [String: FoundFile] = [:]

    private func progress(_ id: String, _ f: Double) {
        guard let i = rows.firstIndex(where: { $0.id == id }) else { return }
        if case .done = rows[i].download { return }
        rows[i].download = .loading(f)
    }

    private func set(_ id: String, _ d: Download) {
        guard let i = rows.firstIndex(where: { $0.id == id }) else { return }
        rows[i].download = d
        if case .failed = d { rows[i].isTicked = false }
    }

    /// Every row tried went in: on to the review. Otherwise the failures show, and Add again goes on with the rest.
    private func downloadsEnded(game: String, tried: Set<String>) {
        guard !Task.isCancelled else { return }
        phase = .done
        let failed = rows.contains { row in
            guard tried.contains(row.id), case .failed = row.download else { return false }
            return true
        }
        let done = rows.filter { $0.isTicked && $0.download == .done }.compactMap { files[$0.id] }
        if !failed, !done.isEmpty { finished = (done, game) }
    }

    /// Cancel or the sheet closed: stop searching and downloading. The downloaded copies are removed unless they
    /// went to the review.
    func cancel() {
        task?.cancel()
        task = nil
        if finished == nil { discardCopies() }
    }

    /// The temporary copies are gone (copied into the library, or not wanted).
    func discardCopies() {
        for f in files.values { try? FileManager.default.removeItem(at: f.url.deletingLastPathComponent()) }
        files = [:]
    }

    /// A temporary copy, named after the book (the library copies it in, like a picked file).
    private static func write(_ data: Data, title: String) throws -> URL {
        let folder = URL.temporaryDirectory.appending(path: "Found/\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let name = title.replacing(/[\/:\\?%*|"<>]/, with: "-").prefix(80)
        let url = folder.appending(path: "\(name.isEmpty ? "Rulebook" : String(name)).pdf")
        try data.write(to: url)
        return url
    }

    static func message(for error: Error) -> String {
        if let e = error as? FindError { return e.message }
        if let e = error as? ClaudeAPIError {
            if e.status == 429 { return e.retryAfter == nil ? "Today's limit is reached. Try again tomorrow." : "Too many searches. Try again in a minute." }
            if e.status == 401 { return "Couldn't sign in to the ackshually server." }
            return e.message ?? "The search failed. Try again."
        }
        if error is URLError { return "No connection. Try again." }
        return "The search failed. Try again."
    }
}
