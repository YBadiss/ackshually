import Foundation
import Observation
import AckshuallyCore

/// Every game's conversations, saved through `LibraryStorage` as one log per game: records what open games report
/// (`SessionEvent`: answers and ratings). Owned by `LibraryModel`, which does the navigation.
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

    // MARK: Recording

    /// `conversation` starts here if this is its first answer, so nothing empty is ever saved.
    func record(_ event: SessionEvent, in conversation: UUID, of game: LibraryEntry) {
        if case .photo(let photo) = event { return storage.keep(photo) }
        change(game.id) { log in
            switch event {
            case .photo: break
            case .answered(let turn): log.record(turn, in: conversation, books: game.books(turn.books), language: game.playLanguage)
            case .rated(let turn, let rating): log.rate(turn, rating)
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
