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
                         finder: (any RulebookFinding)? = nil,
                         admin: (any UsageAdministration)? = nil) -> AppDependencies {
        AppDependencies(credentials: credentials, settings: settings, library: library,
                        providers: providers ?? LiveAnswerProviders(credentials: credentials, settings: settings),
                        suggestions: suggestions ?? LiveRulebookSuggestions(credentials: credentials),
                        preparation: preparation ?? ScriptedPreparation(),
                        finder: finder ?? ScriptedFinder(available: false),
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

    func upload(_ pdf: Data) async throws -> String? { state.withLock { $0.uploads += 1 }; return uploadLanguage }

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
/// pause between events, and per-URL imports: by default every step succeeds (the book small, read, sorted with the
/// search's role); `failures` stops one at a step. Records the queries and the imports.
final class ScriptedFinder: RulebookFinding, @unchecked Sendable {
    let isAvailable: Bool
    let events: [FindEvent]
    let failure: (any Error & Sendable)?
    let pause: Duration
    /// URL → where and why its import stops.
    let failures: [URL: ImportFailure]
    /// URL → its shrink (from, to); others are small.
    let shrinks: [URL: (Int, Int)]
    let pdf: Data
    /// Each step waits this long (previews and the cancel test: to see the steps).
    let stepTime: Duration
    private let state = Mutex<(queries: [String], languages: [String], imported: [URL])>(([], [], []))

    init(available: Bool = true, events: [FindEvent] = [], failure: (any Error & Sendable)? = nil, pause: Duration = .zero,
         failures: [URL: ImportFailure] = [:], shrinks: [URL: (Int, Int)] = [:], pdf: Data = Data("%PDF-1.7 found".utf8),
         stepTime: Duration = .zero) {
        isAvailable = available
        self.events = events
        self.failure = failure
        self.pause = pause
        self.failures = failures
        self.shrinks = shrinks
        self.pdf = pdf
        self.stepTime = stepTime
    }

    var queries: [String] { state.withLock { $0.queries } }
    /// The language each search asked for (#102), in order.
    var languages: [String] { state.withLock { $0.languages } }
    var imported: [URL] { state.withLock { $0.imported } }

    func search(_ query: String, language: String) -> AsyncThrowingStream<FindEvent, Error> {
        state.withLock { $0.queries.append(query); $0.languages.append(language) }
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

    func importBook(_ row: FoundRulebook, game: String?) -> AsyncThrowingStream<ImportEvent, Error> {
        state.withLock { $0.imported.append(row.url) }
        let failure = failures[row.url], shrink = shrinks[row.url], stepTime = stepTime, size = pdf.count
        let id = RulebookServer.id(of: pdf)
        let steps: [(ImportFailure.Step, ImportEvent)] = [
            (.download, .downloading(bytes: size / 2, total: size)), (.download, .downloaded(bytes: size)),
            (.shrink, shrink.map { .shrunk(from: $0.0, to: $0.1) } ?? .shrinkSkipped), (.read, .reading),
            (.sort, .sorted(SortedBook(game: row.game ?? game, role: row.role, title: row.title, firstPages: "\(row.title) · page one"))),
            (.sort, .ready(id: id, pages: 1, bytes: size)),
        ]
        return AsyncThrowingStream { c in
            let task = Task {
                for (step, e) in steps {
                    if stepTime > .zero { try? await Task.sleep(for: stepTime) }
                    if Task.isCancelled { return c.finish(throwing: CancellationError()) }
                    if let failure, failure.step == step { return c.finish(throwing: failure) }
                    c.yield(e)
                }
                c.finish()
            }
            c.onTermination = { _ in task.cancel() }
        }
    }

    func pdf(id: String) async throws -> Data { pdf }
}
