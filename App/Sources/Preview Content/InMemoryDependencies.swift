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
                         finder: (any RulebookFinding)? = nil) -> AppDependencies {
        AppDependencies(credentials: credentials, settings: settings, library: library,
                        providers: providers ?? LiveAnswerProviders(credentials: credentials, settings: settings),
                        suggestions: suggestions ?? LiveRulebookSuggestions(credentials: credentials),
                        preparation: preparation ?? ScriptedPreparation(),
                        finder: finder ?? ScriptedFinder(available: false))
    }
}

/// The server's OCR for previews and tests (#56): each book's statuses in turn (the last one repeats), a fixed
/// copy, and what was uploaded and forgotten. Unavailable (no server) by default.
final class ScriptedPreparation: BookPreparation, @unchecked Sendable {
    let isAvailable: Bool
    private let state: Mutex<(statuses: [ServerOCRStatus?], next: Int, uploads: Int, forgotten: [String])>
    let copyData: Data

    init(available: Bool = false, statuses: [ServerOCRStatus?] = [], copy: Data = Data("%PDF-ocr".utf8)) {
        isAvailable = available
        state = Mutex((statuses, 0, 0, []))
        copyData = copy
    }

    var uploads: Int { state.withLock { $0.uploads } }
    var forgotten: [String] { state.withLock { $0.forgotten } }

    func upload(_ pdf: Data) async throws { state.withLock { $0.uploads += 1 } }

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

/// Find Online for previews and tests (#57): a fixed search (events, then an optional failure) after an optional
/// pause between events, and per-URL download outcomes (a fixed PDF by default). Records what was fetched.
final class ScriptedFinder: RulebookFinding, @unchecked Sendable {
    let isAvailable: Bool
    let events: [FindEvent]
    let failure: (any Error & Sendable)?
    let pause: Duration
    /// URL → failure; others download `pdf`.
    let failures: [URL: FindError]
    let pdf: Data
    /// Each download waits this long (previews: to see progress).
    let downloadTime: Duration
    private let state = Mutex<(queries: [String], fetched: [URL])>(([], []))

    init(available: Bool = true, events: [FindEvent] = [], failure: (any Error & Sendable)? = nil, pause: Duration = .zero,
         failures: [URL: FindError] = [:], pdf: Data = Data("%PDF-1.7 found".utf8), downloadTime: Duration = .zero) {
        isAvailable = available
        self.events = events
        self.failure = failure
        self.pause = pause
        self.failures = failures
        self.pdf = pdf
        self.downloadTime = downloadTime
    }

    var queries: [String] { state.withLock { $0.queries } }
    var fetched: [URL] { state.withLock { $0.fetched } }

    func search(_ query: String) -> AsyncThrowingStream<FindEvent, Error> {
        state.withLock { $0.queries.append(query) }
        let (events, failure, pause) = (events, failure, pause)
        return AsyncThrowingStream { c in
            let task = Task {
                for e in events {
                    if pause > .zero { try? await Task.sleep(for: pause) }
                    if Task.isCancelled { return }
                    c.yield(e)
                }
                c.finish(throwing: failure)
            }
            c.onTermination = { _ in task.cancel() }
        }
    }

    func fetch(_ row: FoundRulebook, game: String?, progress: @escaping @Sendable (Double) -> Void) async throws -> FetchedRulebook {
        state.withLock { $0.fetched.append(row.url) }
        if downloadTime > .zero {
            for step in 1...4 {
                try await Task.sleep(for: downloadTime / 4)
                progress(Double(step) / 4)
            }
        }
        if let f = failures[row.url] { throw f }
        return FetchedRulebook(id: RulebookServer.id(of: pdf), pages: 1, data: pdf)
    }
}
