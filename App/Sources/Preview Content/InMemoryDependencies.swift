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
                         providers: (any AnswerProviderFactory)? = nil,
                         suggestions: (any RulebookSuggestions)? = nil,
                         preparation: (any BookPreparation)? = nil,
                         downloads: (any PDFDownloading)? = nil,
                         admin: (any UsageAdministration)? = nil,
                         requiresAccount: Bool = false) -> AppDependencies {
        AppDependencies(credentials: credentials, accounts: credentials.sessions.accounts, requiresAccount: requiresAccount, settings: settings, library: library,
                        providers: providers ?? LiveAnswerProviders(credentials: credentials, settings: settings),
                        suggestions: suggestions ?? LiveRulebookSuggestions(credentials: credentials),
                        preparation: preparation ?? ScriptedPreparation(),
                        downloads: downloads ?? ScriptedDownloader(),
                        admin: admin ?? ScriptedAdministration())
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
         uploadLanguage: String? = nil) {
        isAvailable = available
        state = Mutex((statuses, 0, 0, []))
        copyData = copy
        self.uploadLanguage = uploadLanguage
    }

    var uploads: Int { state.withLock { $0.uploads } }
    var forgotten: [String] { state.withLock { $0.forgotten } }

    func upload(_ pdf: Data, id: String) async throws -> String? { state.withLock { $0.uploads += 1 }; return uploadLanguage }

    func status(id: String) async throws -> ServerOCRStatus? {
        state.withLock { s in
            guard !s.statuses.isEmpty else { return ServerOCRStatus(state: .none) }
            let i = min(s.next, s.statuses.count - 1)
            s.next += 1
            return s.statuses[i]
        }
    }

    func copy(id: String) async throws -> Data { copyData }

    func forget(id: String) async { state.withLock { $0.forgotten.append(id) } }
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
