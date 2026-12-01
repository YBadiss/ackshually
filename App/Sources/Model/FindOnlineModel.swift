import Foundation
import Observation
import AckshuallyCore

/// Find Online (#57, S15), one step at a time, one sheet:
///   1. **found**: the query and its language (#102: the device's, or the one picked next to the query), the rows as
///      they stream in (that language's first, ticked when official and current; the others after them, marked and
///      ticked only when the language has none), Open in Browser on each. Nothing is downloaded or checked here.
///   2. **Download N** starts 3 for the ticked rows.
///   3. **processing**: the server takes each file through download → shrink → read → sort, two at a time, each row
///      showing its steps; then on to 4 by itself. All failed: Try Again or Back to Results.
///   4. **confirm**: the library's step (`LibraryModel.foundStage`, handed the books through `onProcessed`).
/// Cancel stops whatever runs at any step.
@MainActor
@Observable
final class FindOnlineModel {
    enum Phase: Equatable {
        case idle
        /// "Searching “…”…" / "Reading ledergames.com…".
        case searching(String)
        /// The results are in: tick, look, Download.
        case found
        /// The search failed.
        case failed(String)
        case processing
        /// Every file failed: Try Again or Back to Results.
        case allFailed
        /// At least one file is in: the library shows the confirm step.
        case confirm
    }

    /// One step of a file's processing, in order: download, shrink, read, sort.
    typealias Step = ImportFailure.Step

    enum StepState: Equatable, Sendable {
        case waiting
        /// Working on it; the download's fraction when known.
        case working(Double?)
        /// Done, with a detail ("96 → 18 MB").
        case done(String?)
        /// Not needed (a small file isn't shrunk).
        case skipped
        case failed
    }

    struct Row: Identifiable, Equatable {
        var book: FoundRulebook
        var isTicked: Bool
        /// In another language than the one searched (#102): shown after the others, marked.
        var isOtherLanguage = false
        var id: String { book.id }
    }

    /// A ticked book on its way (step 3).
    struct Item: Identifiable, Equatable {
        var book: FoundRulebook
        var steps: [Step: StepState] = Dictionary(uniqueKeysWithValues: Step.allCases.map { ($0, .waiting) })
        var failure: ImportFailure?
        var result: Processed?
        var id: String { book.id }

        func state(_ step: Step) -> StepState { steps[step] ?? .waiting }
    }

    /// A processed book, ready for the confirm step: a temporary copy and what the server said about it.
    struct Processed: Equatable, Sendable {
        var file: FoundFile
        /// Its id on the server (the sha256 of the bytes kept): asking later needs no upload.
        var serverID: String
        /// The first pages' text: the cover text shown before adding.
        var firstPages: String
        /// Its language (#102): the server's detection, else the search's row; nil: unknown.
        var language: String? = nil
    }

    var query: String
    /// The language the players want (#102): ISO 639-1; the device's by default. Changing it (the picker next to the
    /// query) searches results already shown again in the new language.
    var language: String {
        didSet {
            guard language != oldValue else { return }
            if phase == .found || { if case .failed = phase { true } else { false } }() { search() }
        }
    }
    /// The game page this search started from (its game pre-filled); nil from My Games.
    let gameID: String?
    private(set) var phase: Phase = .idle
    private(set) var rows: [Row] = []
    private(set) var items: [Item] = []
    /// Step 3 is over with at least one book: the library takes them (and shows step 4).
    @ObservationIgnored var onProcessed: ((_ books: [Processed], _ game: String, _ failed: [Item]) -> Void)?

    @ObservationIgnored private let finder: any RulebookFinding
    @ObservationIgnored private var task: Task<Void, Never>?
    /// Files processed at once.
    static let parallelImports = 2

    init(finder: any RulebookFinding, query: String = "", gameID: String? = nil, language: String = "en") {
        self.finder = finder
        self.query = query
        self.gameID = gameID
        self.language = language
    }

    /// Previews and layout tests: a screen in a given state, nothing running.
    init(finder: any RulebookFinding = ScriptedFinder(), query: String, phase: Phase, rows: [Row], items: [Item] = [],
         language: String = "en") {
        self.finder = finder
        self.query = query
        self.gameID = nil
        self.language = language
        self.phase = phase
        self.rows = rows
        self.items = items
    }

    var isSearching: Bool { if case .searching = phase { true } else { false } }
    /// The query can be searched (again): not while files are processed.
    var canSearch: Bool {
        !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && phase != .processing && phase != .allFailed && phase != .confirm
    }

    /// Ticked rows the server can process.
    var ticked: [Row] { rows.filter { $0.isTicked && $0.book.downloadable } }
    var canDownload: Bool { phase == .found && !ticked.isEmpty }

    /// The game the books go under: the search's name for it ("Root"), else the query.
    var gameName: String {
        rows.lazy.compactMap(\.book.game).first ?? query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    // MARK: 1 · Found

    /// A row in the searched language (or one whose language is unknown or several) goes with that language's.
    private func inLanguage(_ book: FoundRulebook) -> Bool {
        guard let l = book.language, l != BookLanguage.multi else { return true }
        return l == language
    }

    /// The searched language's rows first, each group in the order found.
    private func insert(_ book: FoundRulebook) {
        let other = !inLanguage(book)
        let row = Row(book: book, isTicked: book.isSuggested && !other, isOtherLanguage: other)
        if other { rows.append(row) } else { rows.insert(row, at: rows.firstIndex(where: \.isOtherLanguage) ?? rows.endIndex) }
    }

    /// No official book in the searched language: the others are ticked instead, so Download still gets the rules.
    private func tickOtherLanguagesIfNeeded() {
        guard !rows.contains(where: { $0.isTicked }), !rows.contains(where: { !$0.isOtherLanguage && $0.book.isSuggested }) else { return }
        for i in rows.indices where rows[i].book.isSuggested { rows[i].isTicked = true }
    }

    func search() {
        guard canSearch else { return }
        task?.cancel()
        rows = []
        phase = .searching("")
        let stream = finder.search(query.trimmingCharacters(in: .whitespacesAndNewlines), language: language)
        task = Task { [weak self] in
            do {
                for try await event in stream {
                    guard let self, !Task.isCancelled else { return }
                    switch event {
                    case .searching(let q): self.phase = .searching(q)
                    case .reading(let host): self.phase = .searching(host)
                    case .found(let book):
                        if !self.rows.contains(where: { $0.id == book.id }) { self.insert(book) }
                    case .done:
                        self.tickOtherLanguagesIfNeeded()
                        self.phase = .found
                    }
                }
                if let self, self.isSearching {
                    self.tickOtherLanguagesIfNeeded()
                    self.phase = .found
                }
            } catch {
                guard let self, !Task.isCancelled else { return }
                self.phase = .failed(Self.message(for: error))
            }
        }
    }

    func toggle(_ id: String) {
        guard phase == .found, let i = rows.firstIndex(where: { $0.id == id }), rows[i].book.downloadable else { return }
        rows[i].isTicked.toggle()
    }

    // MARK: 2 · Download, 3 · Processing

    /// Download N: the ticked rows, and only they, go to the server's steps.
    func download() {
        guard canDownload else { return }
        items = ticked.map { Item(book: $0.book) }
        process(items.map(\.id))
    }

    /// All failed → Try Again: the failed files go through their steps again.
    func retry() {
        guard phase == .allFailed else { return }
        let ids = items.filter { $0.failure != nil }.map(\.id)
        for id in ids { update(id) { $0 = Item(book: $0.book) } }
        process(ids)
    }

    /// All failed → Back to Results: the list as it was, ticks kept.
    func backToResults() {
        guard phase == .allFailed else { return }
        items = []
        phase = .found
    }

    private func process(_ ids: [String]) {
        task?.cancel()
        phase = .processing
        let game = gameName
        let books = items.filter { ids.contains($0.id) }.map(\.book)
        task = Task { [weak self, finder] in
            await withTaskGroup(of: Void.self) { group in
                var queue = books[...]
                for _ in 0..<Self.parallelImports {
                    if let b = queue.popFirst() { group.addTask { await self?.importOne(b, game: game, finder: finder) } }
                }
                while await group.next() != nil {
                    if let b = queue.popFirst() { group.addTask { await self?.importOne(b, game: game, finder: finder) } }
                }
            }
            self?.processingEnded(game: game)
        }
    }

    private func importOne(_ book: FoundRulebook, game: String, finder: any RulebookFinding) async {
        let id = book.id
        var sorted: SortedBook?
        set(id, .download, .working(nil))
        do {
            for try await event in finder.importBook(book, game: game) {
                guard !Task.isCancelled else { return }
                switch event {
                case .downloading(let bytes, let total):
                    set(id, .download, .working(total > 0 ? Double(bytes) / Double(total) : nil))
                case .downloaded(let bytes):
                    set(id, .download, .done(Self.megabytes(bytes)))
                    set(id, .shrink, .working(nil))
                case .shrunk(let from, let to):
                    set(id, .shrink, .done("\(Self.megabytes(from)) → \(Self.megabytes(to))"))
                case .shrinkSkipped:
                    set(id, .shrink, .skipped)
                case .reading:
                    set(id, .read, .working(nil))
                case .sorted(let s):
                    sorted = s
                    set(id, .read, .done(nil))
                    set(id, .sort, .done(s.role.displayName))
                case .ready(let serverID, _, _):
                    let data = try await finder.pdf(id: serverID)
                    let title = sorted?.title ?? book.title
                    let url = try Self.write(data, title: title)
                    let file = FoundFile(url: url, title: title, role: sorted?.role ?? book.role, sourceDomain: book.sourceDomain)
                    update(id) {
                        $0.result = Processed(file: file, serverID: serverID, firstPages: sorted?.firstPages ?? "",
                                              language: sorted?.language ?? book.language)
                    }
                }
            }
        } catch is CancellationError {
            return
        } catch let f as ImportFailure {
            fail(id, f.localized)
        } catch {
            guard !Task.isCancelled else { return }
            fail(id, ImportFailure(step: current(id) ?? .download, message: Self.message(for: error)))
        }
        if !Task.isCancelled, items.first(where: { $0.id == id })?.result == nil, items.first(where: { $0.id == id })?.failure == nil {
            fail(id, ImportFailure(step: current(id) ?? .download, message: String(localized: "It stopped early. Try again.", comment: "Find Online: a book's processing ended without a result")))
        }
    }

    /// The step a file is on (the first not done).
    private func current(_ id: String) -> Step? {
        guard let item = items.first(where: { $0.id == id }) else { return nil }
        return Step.allCases.first { if case .working = item.state($0) { true } else { false } }
            ?? Step.allCases.first { item.state($0) == .waiting }
    }

    private func fail(_ id: String, _ f: ImportFailure) {
        update(id) {
            $0.failure = f
            $0.steps[f.step] = .failed
        }
    }

    private func set(_ id: String, _ step: Step, _ state: StepState) { update(id) { $0.steps[step] = state } }

    private func update(_ id: String, _ change: (inout Item) -> Void) {
        guard let i = items.firstIndex(where: { $0.id == id }) else { return }
        change(&items[i])
    }

    private func processingEnded(game: String) {
        guard !Task.isCancelled, phase == .processing else { return }
        let done = items.compactMap(\.result)
        guard !done.isEmpty else {
            phase = .allFailed
            return
        }
        phase = .confirm
        onProcessed?(done, game, items.filter { $0.failure != nil })
    }

    // MARK: Cancel

    /// Cancel (any step) or the sheet closed: the search and the processing stop, and the temporary copies go.
    func cancel() {
        task?.cancel()
        task = nil
        discardCopies()
    }

    /// The temporary copies are gone (copied into the library, or not wanted).
    func discardCopies() {
        for p in items.compactMap(\.result) { try? FileManager.default.removeItem(at: p.file.url.deletingLastPathComponent()) }
    }

    // MARK: Helpers

    /// A temporary copy, named after the book (the library copies it in, like a picked file).
    private static func write(_ data: Data, title: String) throws -> URL {
        let folder = URL.temporaryDirectory.appending(path: "Found/\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let name = title.replacing(/[\/:\\?%*|"<>]/, with: "-").prefix(80)
        let url = folder.appending(path: "\(name.isEmpty ? "Rulebook" : String(name)).pdf")
        try data.write(to: url)
        return url
    }

    static func megabytes(_ bytes: Int) -> String {
        Measurement(value: Double(bytes) / 1_000_000, unit: UnitInformationStorage.megabytes)
            .formatted(.measurement(width: .abbreviated, usage: .asProvided, numberFormatStyle: .number.precision(.fractionLength(bytes < 10_000_000 ? 1 : 0))))
    }

    static func message(for error: Error) -> String {
        if let e = error as? FindError { return e.localizedMessage }
        if let e = error as? ImportFailure { return e.localized.message }
        if let e = error as? ClaudeAPIError {
            if e.status == 429 {
                return e.retryAfter == nil ? String(localized: "Today's limit is reached. Try again tomorrow.", comment: "Find Online: the server's daily cap")
                    : String(localized: "Too many searches. Try again in a minute.", comment: "Find Online: the server's per-minute limit")
            }
            if e.status == 401 { return String(localized: "Couldn't sign in to the ackshually server.", comment: "Find Online error") }
            return String(localized: "The search failed. Try again.", comment: "Find Online error")
        }
        if error is URLError { return String(localized: "No connection. Try again.", comment: "Find Online error: offline") }
        return String(localized: "The search failed. Try again.", comment: "Find Online error")
    }
}
