import UIKit
import Synchronization
import AckshuallyCore

// In-memory dependencies for previews and unit tests: nothing touches the Keychain, UserDefaults or the
// library folder.

extension AppDependencies {
    /// Previews' default (also the environment's): no credential, demo answers for the sample, an empty library.
    static let preview = AppDependencies.inMemory()

    static func inMemory(credentials: InMemoryCredentials = InMemoryCredentials(),
                         settings: InMemorySettings = InMemorySettings(),
                         library: InMemoryLibraryStorage = InMemoryLibraryStorage(),
                         remote: (any LibraryRemote)? = nil,
                         providers: (any AnswerProviderFactory)? = nil,
                         suggestions: (any RulebookSuggestions)? = nil,
                         preparation: (any BookPreparation)? = nil,
                         downloads: (any PDFDownloading)? = nil,
                         inviting: (any Inviting)? = nil,
                         requiresAccount: Bool = false) -> AppDependencies {
        AppDependencies(credentials: credentials, accounts: credentials.sessions.accounts, requiresAccount: requiresAccount, settings: settings, library: library,
                        remote: remote ?? ScriptedLibraryRemote(),
                        providers: providers ?? LiveAnswerProviders(credentials: credentials, settings: settings),
                        suggestions: suggestions ?? LiveRulebookSuggestions(credentials: credentials),
                        preparation: preparation ?? ScriptedPreparation(),
                        downloads: downloads ?? ScriptedDownloader(),
                        inviting: inviting ?? ScriptedInviting(),
                        privacyPolicy: URL(string: "https://example.com/privacy")!)
    }
}

/// The server's OCR for previews and tests (#56): each book's statuses in turn (the last one repeats), a fixed
/// copy, and what was uploaded and forgotten. Unavailable (no server) by default.
final class ScriptedPreparation: BookPreparation, @unchecked Sendable {
    let isAvailable: Bool
    private let state: Mutex<(statuses: [ServerOCRStatus?], next: Int, uploads: Int, forgotten: [String])>
    let copyData: Data
    /// The language the server replies with on upload.
    let uploadLanguage: String?

    init(available: Bool = false, statuses: [ServerOCRStatus?] = [], copy: Data = Data("%PDF-ocr".utf8),
         uploadLanguage: String? = nil, books: ServerBooks? = nil) {
        self.books = books
        isAvailable = available
        state = Mutex((statuses, 0, 0, []))
        copyData = copy
        self.uploadLanguage = uploadLanguage
    }

    var uploads: Int { state.withLock { $0.uploads } }
    var forgotten: [String] { state.withLock { $0.forgotten } }

    /// The account's books by id, when the test gives them.
    let books: ServerBooks?

    func upload(_ pdf: Data, id: String) async throws -> String? {
        state.withLock { $0.uploads += 1 }
        try books?.put(pdf, id: id)
        return uploadLanguage
    }

    func status(id: String) async throws -> ServerOCRStatus? {
        state.withLock { s in
            guard !s.statuses.isEmpty else { return ServerOCRStatus(state: .none) }
            let i = min(s.next, s.statuses.count - 1)
            s.next += 1
            return s.statuses[i]
        }
    }

    func copy(id: String) async throws -> Data { try books?.get(id) ?? copyData }

    func cover(id: String) async throws -> Data {
        _ = try books?.get(id)
        return await GamePageFixtures.madeUpCover("Cover", color: 0x2F5E8C).jpegData(compressionQuality: 0.8) ?? Data()
    }

    func forget(id: String) async { state.withLock { $0.forgotten.append(id) } }
}

/// The books of an account on the server, shared by the devices of a test.
final class ServerBooks: Sendable {
    private let state = Mutex<(books: [String: Data], offline: Bool)>(([:], false))

    var ids: Set<String> { state.withLock { Set($0.books.keys) } }
    var offline: Bool {
        get { state.withLock { $0.offline } }
        set { state.withLock { $0.offline = newValue } }
    }

    func put(_ pdf: Data, id: String) throws {
        try state.withLock {
            if $0.offline { throw URLError(.notConnectedToInternet) }
            $0.books[id] = pdf
        }
    }

    func get(_ id: String) throws -> Data {
        try state.withLock {
            guard !$0.offline, let pdf = $0.books[id] else { throw URLError(.notConnectedToInternet) }
            return pdf
        }
    }
}

/// The account's library for previews and tests: `server`'s (nil: out of reach).
final class ScriptedLibraryRemote: LibraryRemote {
    private let state: Mutex<FakeLibraryServer?>

    init(_ server: FakeLibraryServer? = nil) { state = Mutex(server) }

    var server: FakeLibraryServer? {
        get { state.withLock { $0 } }
        set { state.withLock { $0 = newValue } }
    }

    private func reach() throws -> FakeLibraryServer {
        guard let server else { throw URLError(.notConnectedToInternet) }
        return server
    }

    func changes(since revision: Int, games: Int, account: String) async throws -> LibraryPage {
        try reach().changes(since: revision, games: games)
    }
    func send(_ changes: LibraryChanges, account: String) async throws -> LibraryChanges.Reply { try reach().apply(changes) }
}

/// Invitation links for previews and tests: `failure`, or a list that grows.
final class ScriptedInviting: Inviting {
    private let state: Mutex<(invites: InviteLinks, failure: ClaudeAPIError?)>

    init(_ invites: InviteLinks = InviteLinks(links: [], left: 5), failure: ClaudeAPIError? = nil) { state = Mutex((invites, failure)) }

    var failure: ClaudeAPIError? {
        get { state.withLock { $0.failure } }
        set { state.withLock { $0.failure = newValue } }
    }

    func list(account: String) async throws -> InviteLinks {
        try state.withLock { if let f = $0.failure { throw f } else { return $0.invites } }
    }

    func make(account: String) async throws -> InviteLinks {
        try state.withLock {
            if let f = $0.failure { throw f }
            let link = Fixtures.inviteLink("new\($0.invites.links.count)")
            $0.invites.links.insert(link, at: 0)
            $0.invites.left = $0.invites.left.map { $0 - 1 }
            $0.invites.made = link.id
            return $0.invites
        }
    }

    /// Unknown: someone used it meanwhile.
    func cancel(_ id: String, account: String) async throws -> InviteLinks {
        try state.withLock {
            guard let i = $0.invites.links.firstIndex(where: { $0.id == id && !$0.joined }) else {
                throw ClaudeAPIError(status: 404, body: #"{"type":"error","error":{"type":"not_found_error","message":"m","code":"invite_gone"}}"#)
            }
            $0.invites.links.remove(at: i)
            $0.invites.left = $0.invites.left.map { $0 + 1 }
            $0.invites.made = nil
            return $0.invites
        }
    }
}

/// Suggestions for previews and tests: a fixed reply (or failure) after an optional delay; `nil` reply means
/// unavailable (no server route).
struct ScriptedSuggestions: RulebookSuggestions {
    var reply: Result<[RulebookSorter.Suggestion], RulebookSorter.SortError>?
    var delay: Duration = .zero
    /// The files of every call, as the sorter got them (tests).
    let asked = Asked()

    final class Asked: Sendable {
        private let calls = Mutex<[[RulebookSorter.File]]>([])
        var files: [[RulebookSorter.File]] { calls.withLock { $0 } }
        func record(_ files: [RulebookSorter.File]) { calls.withLock { $0.append(files) } }
    }

    var isAvailable: Bool { reply != nil }

    func suggest(_ files: [RulebookSorter.File], games: [RulebookSorter.Game],
                 preferredGameID: String?) async throws -> [RulebookSorter.Suggestion] {
        asked.record(files)
        if delay > .zero { try await Task.sleep(for: delay) }
        guard let reply else { throw CancellationError() }
        return try reply.get().filter { s in files.contains { $0.fileName == s.fileName } }
    }
}

/// Downloads for previews and tests: each link gives a small PDF (or `failure`), after `delay`, reporting half-way
/// first. Records the links asked for.
final class ScriptedDownloader: PDFDownloading, @unchecked Sendable {
    let failure: PDFDownloadError?
    let delay: Duration
    let pdf: Data
    private let state = Mutex<[URL]>([])

    init(failure: PDFDownloadError? = nil, delay: Duration = .zero, pdf: Data = Data("%PDF-1.7 from a link".utf8)) {
        self.failure = failure
        self.delay = delay
        self.pdf = pdf
    }

    var requested: [URL] { state.withLock { $0 } }

    func download(_ url: URL, progress: @escaping @Sendable (Double) -> Void) async throws -> URL {
        state.withLock { $0.append(url) }
        progress(0.5)
        if delay > .zero { try await Task.sleep(for: delay) }
        try Task.checkCancellation()
        if let failure { throw failure }
        let file = URL.temporaryDirectory.appending(path: "scripted-\(UUID().uuidString).pdf")
        try pdf.write(to: file)
        return try URLSessionPDFDownloader.keep(file, named: url.lastPathComponent)
    }
}
