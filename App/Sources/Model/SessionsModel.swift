import Foundation
import Observation
import AckshuallyCore

/// Every game's sessions (S12), saved through `LibraryStorage` as one log per game. Keeps the one rule (one
/// ongoing session per game, in `SessionLog`), answers the game page, and records what
/// open viewers report (`SessionEvent`: answers and ratings). Owned by `LibraryModel`, which does the navigation.
@MainActor
@Observable
final class SessionsModel {
    private(set) var logs: [String: SessionLog] = [:]
    @ObservationIgnored private let storage: any LibraryStorage
    /// Something changed on this device (`SyncModel` sends it).
    @ObservationIgnored var onChange: () -> Void = {}

    /// `load: false` starts empty: `load()` reads the logs off the main thread (launch).
    init(storage: any LibraryStorage, load: Bool = true) {
        self.storage = storage
        if load { logs = Self.byGame(storage.loadSessions()) }
    }

    func load() async {
        let storage = storage
        logs = Self.byGame(await Task.detached(priority: .userInitiated) { storage.loadSessions() }.value)
    }

    private static func byGame(_ logs: [SessionLog]) -> [String: SessionLog] {
        Dictionary(logs.map { ($0.gameID, $0) }, uniquingKeysWith: { a, _ in a })
    }

    func log(_ gameID: String) -> SessionLog { logs[gameID] ?? SessionLog(gameID: gameID) }

    func ongoing(_ gameID: String) -> GameSession? { logs[gameID]?.ongoing }

    func session(_ gameID: String, _ id: UUID) -> GameSession? { logs[gameID]?.session(id) }

    // MARK: Starting and ending

    /// Let's Play with the game's books in play (core + ticked add-ons of its `playLanguage`), in that language.
    /// The ongoing one, if any, ends.
    @discardableResult
    func start(_ game: LibraryEntry, at date: Date = .now) -> GameSession {
        var started: GameSession!
        change(game.id) { started = $0.start(books: game.booksInPlay, language: game.playLanguage, at: date) }
        return started
    }

    /// End Session: the session moves to Past Sessions. The one place a session ends on purpose, so the hook for
    /// processing it later (#51: distil it into memories for the game). Nothing else happens yet.
    func end(_ gameID: String, _ id: UUID, at date: Date = .now) {
        change(gameID) { $0.end(id, at: date) }
    }

    /// Resume Session: a past session is ongoing again; the game's other ongoing session, if any, ends.
    func resume(_ gameID: String, _ id: UUID, at date: Date = .now) {
        change(gameID) { $0.resume(id, at: date) }
    }

    // MARK: Recording

    func record(_ event: SessionEvent, gameID: String, session id: UUID) {
        if case .photo(let photo) = event { return storage.keep(photo) }
        change(gameID) { log in
            switch event {
            case .photo: break
            case .answered(let turn): log.record(turn, in: id)
            case .rated(let turn, let rating): log.rate(turn, rating, in: id)
            }
        }
    }

    // MARK: Deleting games

    /// The games are deleted: their logs go, and are returned for Undo.
    func remove(_ gameIDs: [String]) -> [SessionLog] {
        gameIDs.compactMap { id in
            storage.deleteSessions(gameID: id)
            return logs.removeValue(forKey: id)
        }
    }

    /// Undo: the logs come back.
    func restore(_ restored: [SessionLog]) {
        for log in restored {
            logs[log.gameID] = log
            storage.save(log)
        }
    }

    func removeAll() {
        for id in logs.keys { storage.deleteSessions(gameID: id) }
        logs = [:]
    }

    private func change(_ gameID: String, _ edit: (inout SessionLog) -> Void) {
        var log = log(gameID)
        edit(&log)
        guard log != logs[gameID] else { return }
        logs[gameID] = log
        storage.save(log)
        onChange()
    }

    // MARK: Sync

    /// The logs as merged with the server's.
    func apply(_ new: [String: SessionLog]) {
        for (id, log) in new where logs[id] != log { storage.save(log) }
        for id in logs.keys where new[id] == nil { storage.deleteSessions(gameID: id) }
        logs = new
    }
}
