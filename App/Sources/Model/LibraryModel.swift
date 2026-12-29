import UIKit
import Observation
import AckshuallyCore

/// My Games (S1), game pages (S13) and sessions (S12): the persisted list of games and their books, the
/// navigation path (My Games → a game's page → a session in the viewer), the covers, the "Add N Rulebooks" review of
/// picked PDFs (S14), deletions and removals that can still be undone (their
/// PDFs pending deletion until the app goes to the background), the saved sessions (`sessions`), and a viewer for
/// each of the last `viewerLimit` sessions opened. Opening a session creates its `ViewerModel` (or brings back the
/// one it had), so going back and re-opening it keeps its answer on screen; older viewers are dropped to bound memory
/// (each holds the PDF and a matcher). The session itself is saved, so a dropped viewer reopens from it.
@MainActor
@Observable
final class LibraryModel {
    static let viewerLimit = 3

    private(set) var index: LibraryIndex
    private(set) var path: [GameRoute] = [] {
        // #69: a viewer that is no longer on top hides its answer sheet at once, so the sheet leaves with the pop.
        // Written only when it changes: every write notifies its observers.
        didSet {
            for v in viewers where v.presentation.sheetLeaving != (v.route != path.last) {
                v.presentation.sheetLeaving = v.route != path.last
            }
        }
    }
    /// Keyed by the cover book's file name.
    private(set) var covers: [String: UIImage] = [:]
    /// Viewers of the sessions (and files) opened lately, least recently opened first.
    private(set) var viewers: [ViewerModel] = []
    /// Every game's saved sessions (S12).
    let sessions: SessionsModel
    /// Shown on the list (an import or open that failed).
    var error: String?
    /// S14: picked PDFs (copied, not in the index yet) grouped into games for review. Nothing is saved until Add.
    private(set) var review: ImportBatch?
    /// The open review was started by files shared to the app (#55): it shows over whatever is on screen
    /// (`sharedRulebooksSheet`), not from My Games or a game.
    private(set) var reviewIsShared = false
    /// The shared review's sheet is up; set to false (a swipe down) cancels it.
    var showsSharedReview: Bool {
        get { review != nil && reviewIsShared }
        set { if !newValue && reviewIsShared { cancelReview() } }
    }
    /// Add a Game (S14) is up, from My Games or a game's page.
    var adding: AddGameModel? { didSet { if adding !== oldValue { oldValue?.cancel() } } }
    /// What happens once Add a Game is gone: the review of picked files, or the game's page.
    @ObservationIgnored private var afterAddGame: (@MainActor () -> Void)?
    /// Deletions and removals that can still be undone (their PDFs are pending deletion), oldest first.
    private(set) var removals: [Removal] = []
    /// The "Deleted Root · Undo" / "Removed Riverfolk · Undo" bar (My Games, game page): the latest removal, until the next action or a timeout.
    private(set) var undoBar: Removal?
    /// The window's undo manager the removals were registered with, cleared when they're purged.
    @ObservationIgnored private weak var undoManager: UndoManager?
    /// A game whose session's books are being joined before its viewer opens (Let's Play / Continue show progress).
    private(set) var opening: String?
    /// A recorded answer to show once a session's viewer opens (a good answer tapped on the game page).
    @ObservationIgnored private var showOnOpen: UUID?
    /// The session being opened opens in Game Night (S18).
    @ObservationIgnored private var gameNightOnOpen = false
    /// A question to ask once this game's session opens (one of Chess's, tapped on its page).
    @ObservationIgnored private var askOnOpen: (gameID: String, question: String)?

    @ObservationIgnored private let storage: any LibraryStorage
    @ObservationIgnored private let providers: any AnswerProviderFactory
    @ObservationIgnored private let suggestions: any RulebookSuggestions
    @ObservationIgnored private let preparation: any BookPreparation
    @ObservationIgnored private let settings: any AppSettings
    @ObservationIgnored private let finder: any RulebookFinding
    /// Books uploaded (at import, or for a viewer), by file name → their id on the server, so removing one stops its
    /// OCR (#56).
    @ObservationIgnored private var serverIDs: [String: String] = [:]
    /// Files that got their library name at Add, by the name they had in the review: an upload or a detection started
    /// before Add still reports under that one.
    @ObservationIgnored private var adopted: [String: String] = [:]
    /// Each set of books' glossary terms (by document signature), once the server has them: dictation's words.
    @ObservationIgnored private var glossaryTerms: [String: [String]] = [:]
    /// Books just added, followed until the server has read their scanned pages and their OCR'd copy has replaced the
    /// file, so the first session already has the text layer (one per Add).
    @ObservationIgnored private var importsBeingRead: [UUID: BookPreparationModel] = [:]
    @ObservationIgnored private var sortTask: Task<Void, Never>?
    /// What happens once the review sheet is gone (one sheet can't present while another dismisses).
    @ObservationIgnored private var afterReview: (@MainActor () -> Void)?
    /// Files shared to the app, waiting for the index (cold launch) or for the end of this turn, so the files
    /// iOS hands over together (several selected in Files) make one batch.
    @ObservationIgnored private var shared: [URL] = []
    @ObservationIgnored private var sharedFlush: Task<Void, Never>?

    /// The device's languages (#102), most preferred first: a game with books in several languages starts its first
    /// session in the first of these it has. Tests set their own.
    @ObservationIgnored var preferredLanguages: [String] = LanguageDisplay.device()

    /// False until the index is read; the list shows nothing (not "No Games Yet") until then.
    private(set) var isLoaded: Bool

    /// Something changed on this device, or games were deleted here: `SyncModel` sends it.
    @ObservationIgnored var onChange: () -> Void = {} { didSet { sessions.onChange = onChange } }
    @ObservationIgnored var onDelete: ([String]) -> Void = { _ in }
    /// Books being downloaded from the account.
    @ObservationIgnored private var fetching: [String: Task<Bool, Never>] = [:]
    /// Covers asked for before their book was here: drawn from it when it comes, the server's small picture until then.
    @ObservationIgnored private var coversWanted: [String: (pixelWidth: Int, scale: CGFloat)] = [:]

    var games: [LibraryEntry] { index.entries }

    private func saveIndex() {
        storage.save(index)
        onChange()
    }

    func game(_ id: String) -> LibraryEntry? { index.entry(id: id) }

    /// `loadIndex: false` starts empty: the app calls `load()`, which reads the index (and the sessions) off the main
    /// thread, so launch does no file I/O before the first frame (with Xcode's debugger attached,
    /// each main-thread file call costs ~1 s of diagnostics: launch sat on a blank screen for 12 s).
    init(dependencies: AppDependencies, loadIndex: Bool = true) {
        storage = dependencies.library
        providers = dependencies.providers
        suggestions = dependencies.suggestions
        preparation = dependencies.preparation
        settings = dependencies.settings
        finder = dependencies.finder
        index = loadIndex ? dependencies.library.loadIndex() : LibraryIndex()
        sessions = SessionsModel(storage: dependencies.library, load: loadIndex)
        isLoaded = loadIndex
    }

    /// Reads the saved index and sessions in the background, and deletes what the last run left pending deletion.
    func load() async {
        let storage = storage
        index = await Task.detached(priority: .userInitiated) { storage.loadIndex() }.value
        await sessions.load()
        isLoaded = true
        flushShared()
        await storage.purgePending()
    }

    // MARK: Sync (#141)

    var content: LibraryContent { LibraryContent(games: index.entries, logs: sessions.logs) }

    /// The library as merged with the account's. A game deleted elsewhere leaves with its viewers; a session that got
    /// answers elsewhere is opened again from what's saved.
    func apply(_ new: LibraryContent) {
        let old = content
        guard new != old else { return }
        let gone = old.games.filter { g in !new.games.contains { $0.id == g.id } }
        index = LibraryIndex(entries: new.games)
        sessions.apply(new.logs)
        storage.save(index)
        forget(gone)
        let kept = Set(index.fileNames).union(removals.flatMap(\.fileNames))
        for name in Set(gone.flatMap(\.books).map(\.fileName)).subtracting(kept) {
            covers[name] = nil
            let storage = storage
            Task { await storage.delete(fileName: name) }
        }
        for game in new.games where old.logs[game.id] != new.logs[game.id] {
            viewers.removeAll { $0.route?.gameID == game.id && !path.contains($0.route!) }
            for v in viewers {
                guard case .session(let g, let id)? = v.route, g == game.id, let s = sessions.session(g, id) else { continue }
                v.session.isReadOnly = !s.isOngoing
            }
        }
        for game in new.games where old.games.first(where: { $0.id == game.id }) != game { restageViewers(of: game.id) }
    }

    /// The files were swapped for another account's, or erased (`SyncModel`).
    func reload() async {
        forget(index.entries)
        removals = []
        undoBar = nil
        covers = [:]
        let storage = storage
        index = await Task.detached(priority: .userInitiated) { storage.loadIndex() }.value
        await sessions.load()
    }

    /// The account is gone: what's on the device stays, without the books that were only there.
    func dropMissingBooks() {
        index.prune(keeping: storage.hasFile)
        sessions.apply(sessions.logs.filter { index.entry(id: $0.key) != nil })
        storage.save(index)
    }

    /// Downloads the books that aren't on this device yet. False when one couldn't be.
    @discardableResult
    private func fetch(_ names: [String]) async -> Bool {
        var all = true
        for name in names where !storage.hasFile(name) {
            let task = fetching[name] ?? Task { await download(name) }
            fetching[name] = task
            all = await task.value && all
            fetching[name] = nil
        }
        return all
    }

    private func fetchBooks(of gameID: String) async {
        let names = index.entry(id: gameID)?.books.map(\.fileName) ?? []
        // Again once: a download from before the app was suspended only fails now.
        if !(await fetch(names)) { await fetch(names) }
    }

    /// The app is in front again: what was cut off when it left (the covers on screen, the open game's books) starts over.
    func resumeDownloads() async {
        for (name, cover) in coversWanted where covers[name] == nil {
            await loadCover(fileName: name, pixelWidth: cover.pixelWidth, scale: cover.scale)
        }
        if case .game(let id)? = path.last { await fetchBooks(of: id) }
    }

    private func download(_ name: String) async -> Bool {
        guard preparation.isAvailable, let id = BookFile.fingerprint(of: name), let data = try? await preparation.copy(id: id) else { return false }
        let storage = storage
        guard await Task.detached(priority: .userInitiated, operation: { storage.store(data, as: name) }).value else { return false }
        if let cover = coversWanted.removeValue(forKey: name) { await loadCover(fileName: name, pixelWidth: cover.pixelWidth, scale: cover.scale) }
        return true
    }

    // MARK: Viewers

    /// The viewer open for `route`, if any (the stack's destination reads it; it never creates one).
    func viewer(for route: GameRoute) -> ViewerModel? {
        viewers.first { $0.route == route }
    }

    /// The viewer on top of the stack.
    var current: ViewerModel? { path.last.flatMap(viewer(for:)) }


    private func keep(_ v: ViewerModel) {
        viewers.removeAll { $0 === v }
        viewers.append(v)
        if viewers.count > Self.viewerLimit { viewers.removeFirst(viewers.count - Self.viewerLimit) }
    }

    private func newViewer(_ rb: LoadedRulebook, route: GameRoute) -> ViewerModel {
        viewers.removeAll { $0.route == route }
        let v = ViewerModel(rulebook: rb, providers: providers, route: route, preparation: preparation)
        keep(v)
        prepare(v)
        return v
    }

    /// Uploads the viewer's books so the server reads their scanned pages now (S2, #56); a library book's OCR'd
    /// copy replaces its file, so its text layer stays on the device. Not the sample (demo answers).
    private func prepare(_ v: ViewerModel) {
        let rb = v.rulebook
        guard !rb.isSample else { return }
        let inLibrary: Bool = if case .session? = v.route { true } else { false }
        let books = zip(rb.fileNames, rb.sources).map { BookPreparationModel.Book(fileName: inLibrary ? $0 : nil, pdf: $1.pdf) }
        for b in books { if let name = b.fileName { serverIDs[name] = BookFile.serverID(fileName: name, pdf: b.pdf) } }
        v.preparation.start(books, onLanguage: { [weak self] in self?.recordLanguage($0, $1) }) { [weak self] name, data in
            self?.keepCopy(name, data)
        }
    }

    // MARK: Languages (#102)

    /// The server detected a book's language: kept for a book that has none (the user's choice wins), in the library
    /// or in the review.
    func recordLanguage(_ fileName: String, _ language: String) {
        review?.fillLanguage(fileName, language)
        guard index.fillLanguage(current(fileName), language) else { return }
        saveIndex()
    }

    /// Books from before languages (or whose detection waited for OCR) ask the server once their game's page opens:
    /// its GET detects the language of a book it has; a book it doesn't have is uploaded first.
    private func checkLanguages(_ gameID: String) {
        guard preparation.isAvailable, let game = index.entry(id: gameID) else { return }
        let names = game.books.filter { $0.language == nil }.map(\.fileName)
        guard !names.isEmpty else { return }
        let storage = storage, preparation = preparation
        Task { [weak self] in
            for name in names {
                // Read and hashed off the main thread: a rulebook can be tens of MB.
                guard let (data, id) = await Task.detached(priority: .utility, operation: { () -> (Data, String)? in
                    guard let data = try? Data(contentsOf: storage.url(for: name)) else { return nil }
                    return (data, BookFile.serverID(fileName: name, pdf: data))
                }).value else { continue }
                self?.serverIDs[name] = id
                var status = try? await preparation.status(id: id)
                if status == nil {
                    try? await preparation.upload(data, id: id)
                    status = try? await preparation.status(id: id)
                }
                if let language = status?.language { self?.recordLanguage(name, language) }
            }
        }
    }

    /// What dictation listens for in this viewer: the session's language (in Game Night the app's, which is the one
    /// it answers in: a table can play in French with English rules), the game's title and the books' glossary
    /// (asked once per set of books; the server has it after the game's first answers, so it's asked again until then).
    func speechContext(for viewer: ViewerModel) async -> SpeechContext {
        let rulebook = viewer.session.rulebook
        var language: String?
        var title = rulebook.title
        if case .session(let gameID, let id)? = viewer.route {
            language = sessions.session(gameID, id)?.language ?? game(gameID)?.playLanguage
            title = game(gameID)?.title ?? title
        }
        if viewer.isGameNight { language = LanguageDisplay.app() }
        var terms = glossaryTerms[rulebook.signature] ?? []
        if terms.isEmpty, preparation.isAvailable, !rulebook.isSample {
            terms = (try? await preparation.glossary(for: viewer.session.setRequest)) ?? []
            if !terms.isEmpty { glossaryTerms[rulebook.signature] = terms }
        }
        return SpeechContext(language: language, gameTitle: title, terms: terms)
    }

    /// The language picked on the game page for the next session.
    func setPlayLanguage(_ id: String, _ language: String) {
        index.setPlayLanguage(id, language)
        saveIndex()
    }

    /// A book's language set by hand (its cover's menu); open viewers of sessions in that game pick up the change.
    func setBookLanguage(_ fileName: String, in id: String, to language: String?) {
        index.setLanguage(fileName, in: id, to: language)
        saveIndex()
        restageViewers(of: id)
    }

    /// A library book's OCR'd copy replaces its file (only while the book is still in a game).
    private func keepCopy(_ name: String, _ data: Data) {
        guard index.game(containing: name) != nil else { return }
        storage.replace(fileName: name, with: data)
        serverIDs[name] = BookFile.serverID(fileName: name, pdf: data)
    }

    /// Picked, shared or scanned PDFs go to the server as soon as they're copied in (#56): it checks their pages and
    /// reads the scanned ones while the user reviews, so the first session doesn't wait for OCR. Cancel or Skip
    /// forgets them again.
    private func uploadAtImport(_ fileNames: [String]) {
        guard preparation.isAvailable, !fileNames.isEmpty else { return }
        let storage = storage, preparation = preparation
        Task { [weak self] in
            for name in fileNames {
                guard self?.isImported(name) == true, let file = self?.current(name),
                      let data = await Task.detached(priority: .utility, operation: { try? Data(contentsOf: storage.url(for: file)) }).value
                else { continue }
                let id = BookFile.serverID(fileName: file, pdf: data)
                self?.noteServerID(id, name)
                // Its language, for the review's rows (a scan's comes later, once OCR has read it). From the upload's
                // reply, not a status check: asking for the status would count as opening the book.
                if let language = try? await preparation.upload(data, id: id) { self?.recordLanguage(name, language) }
                // Cancelled or skipped while it was going up: forgotten again.
                if self?.isImported(name) == false { self?.forgetOnServer([self?.current(name) ?? name]) }
            }
        }
    }

    /// Still in the review or in a game.
    private func isImported(_ name: String) -> Bool {
        review?.fileNames.contains(name) == true || index.game(containing: current(name)) != nil
    }

    /// The name a file has now.
    private func current(_ name: String) -> String { adopted[name] ?? name }

    private func noteServerID(_ id: String, _ name: String) { serverIDs[current(name)] = id }

    /// Add: the added books are followed until read, and their OCR'd copies kept, with no viewer open.
    private func followOCR(_ fileNames: [String]) {
        guard preparation.isAvailable, !fileNames.isEmpty else { return }
        let storage = storage
        let id = UUID()
        let follower = BookPreparationModel(preparation: preparation)
        importsBeingRead[id] = follower
        Task { [weak self] in
            let books = await Task.detached(priority: .utility) {
                fileNames.compactMap { name in
                    (try? Data(contentsOf: storage.url(for: name))).map { BookPreparationModel.Book(fileName: name, pdf: $0) }
                }
            }.value
            follower.start(books, onLanguage: { self?.recordLanguage($0, $1) }) { name, data in self?.keepCopy(name, data) }
                onFinish: { self?.importsBeingRead[id] = nil }
        }
    }

    /// Removed books: the server stops reading them.
    private func forgetOnServer(_ fileNames: [String]) {
        // Books are known by their bytes: one still in use under another file name (the same PDF picked twice) stays.
        let ids = Set(fileNames.compactMap { serverIDs.removeValue(forKey: $0) }).subtracting(serverIDs.values)
        guard !ids.isEmpty else { return }
        let preparation = preparation
        Task { for id in ids { await preparation.forget(id: id) } }
    }

    /// A file that stays out of the library (launch arguments): no session.
    private func openFile(_ url: URL) -> ViewerModel? {
        if let v = viewer(for: .file(url)) { keep(v); return v }
        guard let rb = LoadedRulebook(url: url) else {
            error = String(localized: "Couldn't open \(url.lastPathComponent) as a PDF.", comment: "Error: a file name or a game's name")
            return nil
        }
        return newViewer(rb, route: .file(url))
    }

    // MARK: Navigation

    /// The stack's path (`$library.navigationPath`): a game row pushes its page (`.game`), Continue or a session row
    /// pushes `.session` (opened first: a session whose books need joining is pushed when ready); Back pops.
    var navigationPath: [GameRoute] {
        get { path }
        set {
            guard let top = newValue.last, top != path.last else { path = newValue; return }
            if prepare(top) { path = newValue }
        }
    }

    /// True when `route` can be pushed right away.
    private func prepare(_ route: GameRoute) -> Bool {
        error = nil
        let opens: Bool
        switch route {
        case .file(let url):
            opens = openFile(url) != nil
        case .game(let id):
            // A push for a game that's gone (the row a full swipe just deleted still reports its tap) opens nothing:
            // it isn't the "next action" that dismisses the undo bar (#72).
            guard index.entry(id: id) != nil else { return false }
            markOpened(id)
            checkLanguages(id)
            Task { await fetchBooks(of: id) }
            opens = true
        case .session(let gameID, let id):
            opens = openSession(gameID: gameID, id: id)
        }
        undoBar = nil
        return opens
    }

    /// Opens a session's viewer with its books. True when it is ready now (one book, or its viewer is still open);
    /// several books not loaded yet are joined (and those not on this device downloaded) in the background, and pushed when ready.
    private func openSession(gameID: String, id: UUID) -> Bool {
        let route = GameRoute.session(gameID: gameID, id: id)
        guard let game = index.entry(id: gameID), let session = sessions.session(gameID, id) else { return false }
        let playing = game.playing(session)
        if let v = viewer(for: route) {
            keep(v)
            restage(v, for: playing)
            v.session.isReadOnly = !session.isOngoing
            showPending(in: v, session: session)
            askPending(in: v, session: session, gameID: gameID)
            showGameNight(in: v)
            markOpened(gameID)
            return true
        }
        let isHere = playing.booksInPlay.allSatisfy { storage.hasFile($0.fileName) }
        guard playing.booksInPlay.count > 1 || !isHere else {
            guard let rb = storage.load(playing) else {
                error = String(localized: "Couldn't open \(game.title) as a PDF.", comment: "Error: a file name or a game's name")
                return false
            }
            attach(newViewer(rb, route: route), to: session, gameID: gameID)
            markOpened(gameID)
            return true
        }
        Task { await openInBackground(playing, session: session) }
        return false
    }

    private func openInBackground(_ game: LibraryEntry, session: GameSession) async {
        guard opening == nil else { return }
        opening = game.id
        defer {
            opening = nil
            askOnOpen = nil
            gameNightOnOpen = false
        }
        guard await fetch(game.booksInPlay.map(\.fileName)) else {
            error = String(localized: "Couldn't download the rulebooks of \(game.title). Check your connection and try again.", comment: "Error opening a game kept in the account whose PDFs aren't on this device yet; a game's name")
            return
        }
        let storage = storage
        let rb = await Task.detached(priority: .userInitiated) { storage.load(game) }.value
        guard let rb else {
            error = String(localized: "Couldn't open the rulebooks of \(game.title).", comment: "Error: a game's name")
            return
        }
        guard index.entry(id: game.id) != nil, let saved = sessions.session(game.id, session.id) else { return }
        let route = GameRoute.session(gameID: game.id, id: session.id)
        attach(newViewer(rb, route: route), to: saved, gameID: game.id)
        markOpened(game.id)
        path = [.game(id: game.id), route]
    }

    /// A new viewer starts from the saved session (conversation, ratings, its latest answer on the sheet) and saves what happens from now on.
    private func attach(_ v: ViewerModel, to session: GameSession, gameID: String) {
        v.session.restore(session)
        let id = session.id
        v.session.onRecord = { [weak self] event in self?.sessions.record(event, gameID: gameID, session: id) }
        if showOnOpen == nil, let last = session.turns.last { v.show(last) }
        showPending(in: v, session: session)
        askPending(in: v, session: session, gameID: gameID)
        showGameNight(in: v)
    }

    private func showGameNight(in v: ViewerModel) {
        if gameNightOnOpen { v.openGameNight() } else if v.isGameNight { v.closeGameNight() }
        gameNightOnOpen = false
    }

    private func askPending(in v: ViewerModel, session: GameSession, gameID: String) {
        guard let ask = askOnOpen, ask.gameID == gameID, session.isOngoing else { return }
        askOnOpen = nil
        v.session.ask(ask.question)
    }

    private func showPending(in v: ViewerModel, session: GameSession) {
        guard let turnID = showOnOpen else { return }
        showOnOpen = nil
        if let t = session.turn(turnID) { v.show(t) }
    }

    /// An open viewer whose books changed (names, roles, removed books) gets the new set; it applies from its next
    /// question (`AnswerSession.stage`).
    private func restage(_ v: ViewerModel, for game: LibraryEntry) {
        let signature = Library.signature(of: game)
        guard v.session.rulebook.signature != signature, v.stagedSignature != signature else { return }
        v.stagedSignature = signature
        let storage = storage
        v.session.stage(Task { [weak self] in
            await self?.fetch(game.booksInPlay.map(\.fileName))
            return await Task.detached(priority: .userInitiated) { storage.load(game) }.value
        })
    }

    /// Every open viewer of `id`'s sessions picks up the game's current books.
    private func restageViewers(of id: String) {
        guard let game = index.entry(id: id) else { return }
        for v in viewers {
            guard case .session(let gameID, let sid)? = v.route, gameID == id, let s = sessions.session(id, sid) else { continue }
            restage(v, for: game.playing(s))
        }
    }

    private func markOpened(_ id: String) {
        index.markOpened(id)
        saveIndex()
    }

    // MARK: Sessions (S12)

    /// Let's Play on the game page: a new session with the books ticked (the ongoing one ends; the page asked
    /// first), then its viewer.
    /// `gameNight`: it opens in Game Night.
    func startSession(_ gameID: String, gameNight: Bool = false) {
        guard let saved = index.entry(id: gameID), opening == nil else { return }
        // Played in the language picked (or the device's, for a game whose language was never picked), with only
        // that language's books (#102); the language is remembered for next time, like the ticks.
        let game = saved.forNextSession(preferring: preferredLanguages)
        if game.playLanguage != saved.playLanguage {
            index.setPlayLanguage(gameID, game.playLanguage)
            saveIndex()
        }
        let session = sessions.start(game)
        for v in viewers where v.route?.gameID == gameID { v.session.isReadOnly = true }
        open(gameID, session.id, gameNight: gameNight)
    }

    /// Continue, a Playing row, a past session: its viewer, above the game's page.
    func open(_ gameID: String, _ id: UUID, gameNight: Bool = false) {
        if opening == nil { gameNightOnOpen = gameNight }
        navigationPath = [.game(id: gameID), .session(gameID: gameID, id: id)]
    }

    /// A good answer on the game page: its session, at that answer.
    func openAnswer(_ gameID: String, session id: UUID, turn: UUID) {
        showOnOpen = turn
        open(gameID, id)
        if path.last != .session(gameID: gameID, id: id), opening == nil { showOnOpen = nil }
    }

    /// One of Chess's questions, tapped on its page: asked in the session under way, or a new one.
    func ask(_ question: String, in gameID: String) {
        guard opening == nil else { return }
        askOnOpen = (gameID, question)
        if let s = sessions.ongoing(gameID) { open(gameID, s.id) } else { startSession(gameID) }
        // It can't be opened: nothing asks later.
        if error != nil { askOnOpen = nil }
    }

    /// End Session (viewer ⋯, game page, a Playing row's swipe): the session moves to Past Sessions; a viewer
    /// showing it goes back to the game page.
    func endSession(_ gameID: String, _ id: UUID) {
        sessions.end(gameID, id)
        let route = GameRoute.session(gameID: gameID, id: id)
        viewer(for: route)?.session.isReadOnly = true
        if path.last == route { path.removeLast() }
    }

    /// Resume Session on a past session (after "End Tonight's Session?" when another one is ongoing).
    func resumeSession(_ gameID: String, _ id: UUID) {
        sessions.resume(gameID, id)
        for v in viewers {
            guard case .session(let g, let sid)? = v.route, g == gameID else { continue }
            v.session.isReadOnly = sid != id
        }
    }

    // MARK: Books (S13)

    /// Ticks or unticks an add-on for the next session (S13). The ongoing session keeps its books.
    func toggle(_ fileName: String, in id: String) {
        guard let b = index.entry(id: id)?.book(fileName) else { return }
        index.setTicked(fileName, in: id, !b.ticked)
        saveIndex()
    }

    func setRole(_ fileName: String, in id: String, to role: BookRole) {
        index.setRole(fileName, in: id, to: role)
        saveIndex()
        restageViewers(of: id)
    }

    func renameBook(_ fileName: String, in id: String, to title: String) {
        index.renameBook(fileName, in: id, to: title)
        saveIndex()
        restageViewers(of: id)
    }

    func renameGame(_ id: String, to title: String) {
        index.renameGame(id, to: title)
        saveIndex()
        restageViewers(of: id)
    }

    /// Swipe → Remove: the book leaves the game and, once purged, the device (not the game's last core book).
    /// Undoable until then.
    func removeBook(_ fileName: String, from id: String, undoManager: UndoManager? = nil) {
        guard let game = index.entry(id: id), let position = game.books.firstIndex(where: { $0.fileName == fileName }),
              index.removeBook(fileName, from: id) else { return }
        saveIndex()
        var removal = Removal(kind: .book(game.books[position], gameID: id, position: position))
        retire(&removal)
        remember(removal, undoManager: undoManager)
        restageViewers(of: id)
    }

    /// Remove on a game's only book, after "Delete <game>?" (S13): the game goes with it.
    func deleteGame(_ id: String, undoManager: UndoManager? = nil) {
        guard let game = index.entry(id: id) else { return }
        delete([game], undoManager: undoManager)
    }

    /// A book added to "Root" named "Root Riverfolk" is shown as "Riverfolk" (the game's name is implied).
    static func bookTitle(_ title: String, in game: LibraryEntry) -> String {
        let name = game.title
        // "Root Riverfolk", "Root: Underworld", "Root - FAQ"; not "Rootbotics".
        guard title.count > name.count, title.lowercased().hasPrefix(name.lowercased()),
              let next = title.dropFirst(name.count).first, !next.isLetter, !next.isNumber else { return title }
        let rest = title.dropFirst(name.count).trimmingCharacters(in: .whitespacesAndNewlines.union(.punctuationCharacters))
        return rest.isEmpty ? title : rest.prefix(1).uppercased() + rest.dropFirst()
    }

    // MARK: Adding

    /// ＋ (My Games), or Add on a game's page: Add a Game, with that game's name filled in.
    func addGame(to gameID: String? = nil) {
        guard adding == nil, review == nil else { return }
        error = nil
        undoBar = nil
        let model = AddGameModel(finder: finder, name: gameID.flatMap(game)?.title ?? "", gameID: gameID)
        model.onAdd = { [weak self] book, pdf, name in await self?.addFound(book, pdf: pdf, name: name, to: gameID) ?? false }
        adding = model
    }

    /// Choose a PDF or Scan the Pages in Add a Game: it closes, then their review opens (one sheet can't present while
    /// another leaves).
    func addInstead(files: [URL]) {
        let gameID = adding?.gameID
        afterAddGame = { [weak self] in self?.addRulebooks(files, to: gameID) }
        adding = nil
    }

    func addInstead(scan: [UIImage]) {
        let gameID = adding?.gameID
        afterAddGame = { [weak self] in self?.addScan(scan, to: gameID) }
        adding = nil
    }

    func addGameDismissed() {
        let next = afterAddGame
        afterAddGame = nil
        next?()
    }

    /// A rulebook found on the web, without a review: into the game it was searched from, or the one with the name typed,
    /// as an add-on; else a new game. Then the game's page.
    private func addFound(_ book: FoundRulebook, pdf: Data, name: String, to gameID: String?) async -> Bool {
        let file = BookFile.name(fingerprint: book.id)
        let storage = storage
        let isHere = await Task.detached(priority: .userInitiated) { storage.hasFile(file) || storage.store(pdf, as: file) }.value
        guard isHere else { return false }
        let game = gameID.flatMap(game) ?? games.first { Self.sameName($0.title, name) }
        let title = game.map { Self.bookTitle(book.title, in: $0) } ?? book.title
        var batch = ImportBatch(files: [(file, title)], preferredGameID: game?.id)
        batch.apply([RulebookSorter.Suggestion(fileName: file, target: game.map { .existing(id: $0.id) } ?? .new(name: name),
                                               role: game == nil ? .core : .addOn, title: title, reason: "", notARulebook: false)],
                    games: games)
        if let language = book.language { batch.fillLanguage(file, language) }
        let created = index.add(batch)
        saveIndex()
        if let game { restageViewers(of: game.id) }
        followOCR([file])
        if let id = game?.id ?? created.first { afterAddGame = { [weak self] in self?.openAdded(id) } }
        adding = nil
        return true
    }

    /// "Tile Garden" and "tile-garden".
    private static func sameName(_ a: String, _ b: String) -> Bool {
        func plain(_ s: String) -> String {
            s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil).filter { $0.isLetter || $0.isNumber }
        }
        return plain(a) == plain(b)
    }

    /// PDFs picked in Add a Game (`gameID`: on a game's page), or dropped on My Games: copy them into the
    /// library folder and open the review (S14) at once, every file under "Sorting…". The suggestion then
    /// groups them; with no server route, or when it fails, each file stays its own game ("Sort these yourself").
    func addRulebooks(_ picked: [URL], to gameID: String? = nil) {
        guard review == nil else { return }
        error = nil
        undoBar = nil
        startReview(picked, gameID: gameID, shared: false)
    }

    /// Scan the Pages (#56): the scanned pages become one PDF ("Scan 28 Nov"), which goes into the same review as picked
    /// files (and to the server at once, like them: it reads the pages while the user reviews).
    func addScan(_ images: [UIImage], to gameID: String? = nil) {
        guard !images.isEmpty, review == nil else { return }
        let title = ScannedPDF.title()
        let folder = URL.temporaryDirectory.appending(path: "Scans", directoryHint: .isDirectory)
        Task {
            let url = await Task.detached(priority: .userInitiated) { try? ScannedPDF.write(images, title: title, in: folder) }.value
            guard let url else {
                error = String(localized: "Couldn't save the scanned pages.", comment: "Error after Scan Pages")
                return
            }
            addRulebooks([url], to: gameID)
            try? FileManager.default.removeItem(at: url)
        }
    }

    private func startReview(_ urls: [URL], gameID: String?, shared: Bool) {
        let target = gameID.flatMap { index.entry(id: $0) }
        let copied = copyIn(urls, target: target)
        guard !copied.isEmpty else { return }
        review = ImportBatch(files: copied, preferredGameID: target?.id)
        reviewIsShared = shared
        uploadAtImport(copied.map(\.fileName))
        sortTask = Task { await sortReview() }
    }

    /// Copies the PDFs among `urls` into the library folder (security-scoped URLs included), titled for `target`.
    private func copyIn(_ urls: [URL], target: LibraryEntry?) -> [(fileName: String, title: String)] {
        var copied: [(fileName: String, title: String)] = []
        for url in urls where Self.isPDF(url) {
            do {
                let copy = try storage.importPDF(from: url)
                let title = storage.title(of: copy)
                adopted[copy.lastPathComponent] = nil
                copied.append((copy.lastPathComponent, target.map { Self.bookTitle(title, in: $0) } ?? title))
            } catch {
                self.error = String(localized: "Import failed: \(error.localizedDescription)", comment: "Error: the system's reason")
            }
        }
        return copied
    }

    private static func isPDF(_ url: URL) -> Bool { url.pathExtension.lowercased() == "pdf" }

    /// PDFs shared to the app (#55: Files, Safari, Mail, Messages or AirDrop → Share → ackshually; `onOpenURL`).
    /// The same path as ＋: copied into the library, then the review (S14) with the suggestion sorting them;
    /// if a review is already open, they join it. Before the index has loaded (a cold launch) they wait for it.
    /// iOS's copies in `Documents/Inbox` are deleted once copied. A file that isn't a PDF gets the usual error.
    func receiveShared(_ urls: [URL]) {
        shared += urls
        guard isLoaded, sharedFlush == nil else { return }
        sharedFlush = Task { [weak self] in self?.flushShared() }
    }

    /// Unit tests: the shared files have reached the review.
    func sharedFilesHandled() async { await sharedFlush?.value }

    private func flushShared() {
        sharedFlush = nil
        let urls = shared.filter(\.isFileURL)
        shared = []
        guard !urls.isEmpty else { return }
        defer { urls.forEach(storage.discardInboxCopy) }
        undoBar = nil
        if review != nil {
            let copied = copyIn(urls, target: review?.preferredGameID.flatMap { index.entry(id: $0) })
            if !copied.isEmpty {
                review?.add(files: copied)
                uploadAtImport(copied.map(\.fileName))
                // Sort everything still under Sorting… again, in one call (a sort in flight is dropped).
                sortTask?.cancel()
                sortTask = Task { await sortReview() }
            }
        } else {
            error = nil
            startReview(urls, gameID: nil, shared: true)
        }
        let refused = urls.filter { !Self.isPDF($0) }
        if refused.count == 1 {
            error = String(localized: "Couldn't open \(refused[0].lastPathComponent) as a PDF.", comment: "Error: a file name or a game's name")
        } else if refused.count > 1 {
            error = String(localized: "Couldn't open \(refused.count) of the shared files as PDFs.", comment: "Error: how many shared files weren't PDFs")
        }
    }

    private func sortReview() async {
        guard let batch = review else { return }
        let games = index.entries
        guard suggestions.isAvailable else {
            review?.leaveUnsorted(games: games)
            return
        }
        let storage = storage
        let names = batch.sorting.map(\.fileName)
        var files = await Task.detached(priority: .userInitiated) {
            names.compactMap { RulebookSorter.File(fileName: $0, url: storage.url(for: $0)) }
        }.value
        let read = await readFirstPages(of: files)
        files = files.map { f in read[f.fileName].map(f.withScannedText) ?? f }
        guard !Task.isCancelled, review != nil else { return }
        let result: [RulebookSorter.Suggestion]?
        do {
            result = try await suggestions.suggest(files, games: games.map(RulebookSorter.Game.init),
                                                   preferredGameID: batch.preferredGameID)
        } catch {
            result = nil
        }
        guard !Task.isCancelled, review != nil else { return }
        if let result { review?.apply(result, games: index.entries) } else { review?.leaveUnsorted(games: index.entries) }
    }

    /// How long a scan waits under Sorting… for the server's words (it is then sorted on its name), and how often
    /// the server is asked.
    static let readingWait: Duration = .seconds(90)
    static let readingPoll: Duration = .seconds(1)

    /// Scans (no text on their first pages) wait under *Sorting…* ("Reading scanned pages…") for the words the
    /// server's OCR reads on those pages (#56): uploaded at import, a book asked about is read first, ~4 s a page.
    /// A book the server says needs no reading, or failed, stops waiting.
    private func readFirstPages(of files: [RulebookSorter.File]) async -> [String: String] {
        let scans = files.filter(\.text.isEmpty).map(\.fileName)
        guard preparation.isAvailable, !scans.isEmpty else { return [:] }
        let storage = storage, preparation = preparation
        let ids: [String: String] = await Task.detached(priority: .userInitiated) {
            Dictionary(uniqueKeysWithValues: scans.compactMap { name in
                (try? Data(contentsOf: storage.url(for: name))).map { (name, BookFile.serverID(fileName: name, pdf: $0)) }
            })
        }.value
        var waiting = Set(ids.keys)
        for name in waiting { review?.setReading(name, true) }
        defer { for name in ids.keys { review?.setReading(name, false) } }
        var words: [String: String] = [:]
        let clock = ContinuousClock(), end = clock.now + Self.readingWait
        while !waiting.isEmpty, !Task.isCancelled, clock.now < end {
            for name in waiting {
                // nil: not uploaded yet (or unreachable): ask again.
                guard let id = ids[name], let status = try? await preparation.status(id: id) else { continue }
                if let text = status.firstPages {
                    words[name] = text
                } else if status.isWorking {
                    continue
                }
                waiting.remove(name)
                review?.setReading(name, false)
            }
            if !waiting.isEmpty { try? await Task.sleep(for: Self.readingPoll) }
        }
        return words
    }

    // Review edits (S14).
    func moveBook(_ fileName: String, toGroup id: String, before: String? = nil) { review?.move(fileName, toGroup: id, before: before) }
    func moveBook(_ fileName: String, toGame id: String) {
        guard let game = index.entry(id: id) else { return }
        review?.move(fileName, toGame: game)
    }
    func moveBookToNewGame(_ fileName: String) { review?.moveToNewGame(fileName) }
    func skipBook(_ fileName: String) { review?.skip(fileName) }
    func setReviewRole(_ fileName: String, _ role: BookRole) { review?.setRole(fileName, role) }
    func renameReviewBook(_ fileName: String, to title: String) { review?.renameBook(fileName, to: title) }
    func renameReviewGroup(_ id: String, to name: String) { review?.renameGroup(id, to: name) }
    func setReviewLanguage(_ fileName: String, _ language: String?) { review?.setLanguage(fileName, to: language) }

    /// Add: the groups go into the library; skipped copies are removed. One new game from My Games opens its page;
    /// otherwise the sheet just closes.
    func confirmReview() {
        guard let batch = review, !batch.isSorting else { return }
        sortTask?.cancel()
        // The files first: the index only ever names files that are there.
        var files: [String: String] = [:]
        for b in batch.groups.flatMap(\.books) { files[b.fileName] = adopt(b.fileName) }
        let created = index.add(batch, files: files)
        saveIndex()
        for id in batch.groups.compactMap({ if case .existing(let id) = $0.target { id } else { nil } }) { restageViewers(of: id) }
        let storage = storage
        for b in batch.skipped { Task { await storage.delete(fileName: b.fileName) } }
        forgetOnServer(batch.skipped.map(\.fileName))
        followOCR(Array(Set(files.values)))
        review = nil
        if batch.preferredGameID == nil, created.count == 1, batch.groups.count == 1, let id = created.first {
            afterReview = { [weak self] in self?.openAdded(id) }
        }
    }

    /// The picked file takes its name in the library, and what's known about it moves along.
    private func adopt(_ name: String) -> String {
        let new = storage.adopt(fileName: name)
        guard new != name else { return name }
        adopted[name] = new
        if let id = serverIDs.removeValue(forKey: name) { serverIDs[new] = serverIDs[new] ?? id }
        if let cover = covers.removeValue(forKey: name) { covers[new] = covers[new] ?? cover }
        return new
    }

    /// Cancel: every copy is removed again.
    func cancelReview() {
        guard let batch = review else { return }
        sortTask?.cancel()
        review = nil
        afterReview = nil
        let storage = storage
        for name in batch.fileNames { Task { await storage.delete(fileName: name) } }
        forgetOnServer(batch.fileNames)
    }

    /// The review sheet is gone: one new game opens now (`open` false: the shared review closed over another
    /// sheet, which stays, so nothing opens under it).
    func reviewDismissed(open: Bool = true) {
        let next = afterReview
        afterReview = nil
        if open { next?() }
    }

    /// A new game just added: its page.
    private func openAdded(_ id: String) {
        guard index.entry(id: id) != nil else { return }
        navigationPath = [.game(id: id)]
    }

    /// The bundled Power Plant Rush, as a game just added (tests).
    func addSample() {
        do { addNewGame(try storage.sampleRulebook()) } catch { self.error = "\(error)" }
    }

    /// Adds the sample without opening it (`-seedSample YES`).
    func seedSample() {
        guard let url = try? storage.sampleRulebook() else { return }
        index.record(fileName: url.lastPathComponent, title: storage.title(of: url))
        saveIndex()
    }

    /// The sample plus its made-up Solar Expansion as an add-on (`-seedSampleSet YES`, S13 screenshots).
    func seedSampleSet() {
        guard let url = try? storage.sampleRulebook(), let solar = try? storage.sampleExpansion() else { return }
        let id = url.lastPathComponent
        index.record(fileName: id, title: storage.title(of: url))
        index.addBook(LibraryBook(fileName: solar.lastPathComponent, title: "Solar Expansion", role: .addOn, ticked: true), to: id)
        saveIndex()
    }

    /// Root in two languages (#102, previews and tests): the generated sample as the English "Law of Root" and a
    /// generated French book, French picked for the next session.
    func seedTwoLanguages() {
        guard let english = try? storage.sampleRulebook() else { return }
        let id = english.lastPathComponent
        index.record(fileName: id, title: "Root")
        index.renameBook(id, in: id, to: "Law of Root")
        index.setLanguage(id, in: id, to: "en")
        let french = storage.url(for: "loi-de-root.pdf")
        if (try? FixtureRulebook.write(to: french, pages: FixtureRulebook.frenchRootPages)) != nil {
            index.addBook(LibraryBook(fileName: french.lastPathComponent, title: "La Loi de Root", language: "fr"), to: id)
        }
        index.setPlayLanguage(id, "fr")
        saveIndex()
    }

    /// Opens a file that stays out of the library (launch arguments): Back returns to the list.
    func openTransient(_ url: URL) {
        guard openFile(url) != nil else { return }
        path = [.file(url)]
    }

    func openSampleTransient() {
        guard let url = try? storage.sampleRulebook() else { return }
        openTransient(url)
    }

    private func addNewGame(_ url: URL) {
        let name = url.lastPathComponent
        index.record(fileName: name, title: storage.title(of: url))
        saveIndex()
        covers[name] = nil
        // A re-import of the same file replaces its contents: its open viewers reload from it.
        viewers.removeAll { $0.route?.gameID == name }
        navigationPath = [.game(id: name)]
    }

    // MARK: Removing

    /// Swipe → Delete (a full swipe too) or the long-press menu's Delete: the game goes at once, like Mail and Notes,
    /// whatever its number of books; the delete is undoable (bar, shake) until the app goes to the background (#72).
    func swipeDelete(_ game: LibraryEntry, undoManager: UndoManager? = nil) {
        delete([game], undoManager: undoManager)
    }

    /// The games leave the list with their session and their place on the stack; their PDFs wait in the
    /// pending-deletion folder, so the delete can be undone until the app goes to the background.
    func delete(_ entries: [LibraryEntry], undoManager: UndoManager? = nil) {
        let removed = index.remove(entries.map(\.id))
        guard !removed.isEmpty else { return }
        onDelete(removed.map(\.id))
        saveIndex()
        var removal = Removal(kind: .games(removed))
        retire(&removal)
        removal.sessions = sessions.remove(removed.map(\.id))
        forget(removed)
        remember(removal, undoManager: undoManager)
    }

    private func forget(_ games: [LibraryEntry]) {
        let ids = Set(games.map(\.id))
        viewers.removeAll { $0.route?.gameID.map(ids.contains) ?? false }
        path.removeAll { $0.gameID.map(ids.contains) ?? false }
    }

    /// The removed books' files wait to be deleted, except those another game still has.
    private func retire(_ removal: inout Removal) {
        let gone = Set(removal.fileNames).subtracting(index.fileNames)
        for name in gone {
            removal.covers[name] = covers.removeValue(forKey: name)
            storage.moveToPending(fileName: name)
        }
        forgetOnServer(Array(gone))
    }

    // MARK: Undo

    private func remember(_ removal: Removal, undoManager: UndoManager?) {
        removals.append(removal)
        undoBar = removal
        guard let undoManager else { return }
        self.undoManager = undoManager
        let id = removal.id
        undoManager.registerUndo(withTarget: self) { model in
            MainActor.assumeIsolated { model.undoRemoval(id) }
        }
        undoManager.setActionName(removal.actionName)
    }

    /// Undo on My Games' bar.
    func undo(_ removal: Removal) {
        undoRemoval(removal.id)
    }

    /// Puts the games back where they were in the list (it's ordered by last opened), or the book back in its
    /// place in its game, with their files and covers. Nothing happens once purged, or if the game a book
    /// came from is gone, or a new import took one of the file names.
    private func undoRemoval(_ id: UUID) {
        guard let i = removals.firstIndex(where: { $0.id == id }) else { return }
        let removal = removals[i]
        switch removal.kind {
        case .games(let games):
            guard games.allSatisfy({ index.entry(id: $0.id) == nil }),
                  storage.restoreFromPending(fileNames: removal.fileNames) else { return }
            index = LibraryIndex(entries: index.entries + games)
            sessions.restore(removal.sessions)
        case .book(let book, let gameID, let position):
            guard var game = index.entry(id: gameID), game.book(book.fileName) == nil,
                  storage.restoreFromPending(fileNames: removal.fileNames) else { return }
            game.books.insert(book, at: min(position, game.books.count))
            index = LibraryIndex(entries: index.entries.filter { $0.id != gameID } + [game])
            restageViewers(of: gameID)
        }
        saveIndex()
        removals.remove(at: i)
        if undoBar?.id == id { undoBar = nil }
        covers.merge(removal.covers) { current, _ in current }
    }

    /// The bar timed out (or `removal` is no longer the latest): it goes, the undo stays.
    func dismissUndoBar(_ removal: Removal? = nil) {
        guard removal == nil || undoBar?.id == removal?.id else { return }
        undoBar = nil
    }

    /// The app went to the background: pending files are deleted and nothing can be undone any more.
    func purgeRemovals() async {
        removals = []
        undoBar = nil
        undoManager?.removeAllActions(withTarget: self)
        await storage.purgePending()
    }

    /// `-emptyLibrary YES`: start from no games.
    func reset() {
        index = storage.reset()
        removals = []
        undoBar = nil
        covers = [:]
        sessions.removeAll()
        viewers = []
        path = []
    }

    // MARK: Covers

    /// Renders (or reads from cache) the cover book's first page at `pixelWidth`, off the main thread.
    func loadCover(for entry: LibraryEntry, pixelWidth: Int, scale: CGFloat) async {
        guard let file = entry.coverBook?.fileName else { return }
        await loadCover(fileName: file, pixelWidth: pixelWidth, scale: scale)
    }

    /// Any book's first page (the review's thumbnails, S14).
    func loadCover(fileName file: String, pixelWidth: Int, scale: CGFloat) async {
        if let c = covers[file], Int(c.size.width * c.scale) >= pixelWidth { return }
        guard storage.hasFile(file) || BookFile.fingerprint(of: file) == nil else {
            coversWanted[file] = (pixelWidth, scale)
            guard covers[file] == nil, let small = await smallCover(file), covers[file] == nil else { return }
            covers[file] = small
            return
        }
        guard let img = await storage.cover(for: storage.url(for: file), pixelWidth: pixelWidth),
              let cg = img.cgImage else { return }
        covers[file] = UIImage(cgImage: cg, scale: scale, orientation: .up)
    }

    /// The server's picture of a book that isn't here: asked for once, then kept on the device.
    private func smallCover(_ file: String) async -> UIImage? {
        if let kept = await storage.smallCover(fileName: file) { return kept }
        guard preparation.isAvailable, let id = BookFile.fingerprint(of: file), let jpeg = try? await preparation.cover(id: id),
              let image = UIImage(data: jpeg) else { return nil }
        // Not for a game deleted, or an account signed out, meanwhile.
        guard index.fileNames.contains(file) else { return nil }
        await storage.keepSmallCover(jpeg, fileName: file)
        return image
    }

    /// Previews: covers made up front.
    func setCover(_ image: UIImage, for fileName: String) { covers[fileName] = image }
}
