import Foundation
import Observation
import OSLog
import AckshuallyCore

/// Keeps My Games the same as the account's library (#141), with Core's `LibrarySync`: at launch, when the app comes back
/// to the front, and shortly after every change. Nothing waits for it. Offline, or when the server fails, the changes stay
/// on the device and go with the next sync.
@MainActor
@Observable
final class SyncModel {
    enum Status: Equatable {
        /// Everything on this device is in the account.
        case saved
        case saving
        /// Something couldn't be sent yet.
        case waiting
    }

    private(set) var status = Status.saving

    @ObservationIgnored private let library: LibraryModel
    @ObservationIgnored private let storage: any LibraryStorage
    @ObservationIgnored private let remote: any LibraryRemote
    @ObservationIgnored private let preparation: any BookPreparation
    @ObservationIgnored private let accounts: Accounts
    /// How long after a change it is sent, and after a failure it's tried again.
    @ObservationIgnored private let delay: Duration
    @ObservationIgnored private let retry: Duration

    /// The library as the server last had it; nil until an account is attached.
    @ObservationIgnored private var state: LibrarySync?
    @ObservationIgnored private var running: Task<Void, Never>?
    /// Something changed during a sync: another follows.
    @ObservationIgnored private var again = false
    @ObservationIgnored private var scheduled: Task<Void, Never>?
    @ObservationIgnored private var saving: Task<Void, Never>?
    /// Books the server wouldn't take: not sent again until the next launch.
    @ObservationIgnored private var refusedBooks: Set<String> = []

    init(library: LibraryModel, dependencies d: AppDependencies, delay: Duration = .seconds(2), retry: Duration = .seconds(60)) {
        self.library = library
        storage = d.library
        remote = d.remote
        preparation = d.preparation
        accounts = d.accounts
        self.delay = delay
        self.retry = retry
        library.onChange = { [weak self] in self?.schedule(after: delay) }
        library.onDelete = { [weak self] in
            self?.state?.delete($0)
            self?.saveState()
        }
    }

    /// Follows the account for as long as the app runs. Call once the library is loaded.
    /// `once`: only the account of now (tests).
    func follow(once: Bool = false) async {
        for await account in accounts.changes {
            if let account {
                await attach(account.id)
                await sync()
            }
            if once { return }
        }
    }

    // MARK: Accounts

    /// The device's library belongs to `account` from now on. Games from before accounts join it; another account's leave.
    private func attach(_ account: String) async {
        guard state?.account != account else { return }
        if state == nil {
            let storage = storage
            state = await Task.detached(priority: .userInitiated) { storage.loadSync() }.value
        }
        if let other = state, other.account != account {
            await saving?.value
            if isSaved(other) { _ = storage.reset() } else { storage.setAside(account: other.account) }
            state = nil
        }
        if state == nil {
            // Only in place of an empty library: games already here stay, and join the account.
            if storage.loadIndex().isEmpty, storage.bringBack(account: account) { state = storage.loadSync() }
            await library.reload()
        }
        if state?.account != account { state = LibrarySync(account: account) }
        saveState()
    }

    /// Before signing out: sends what's left. False when something couldn't be.
    func finish() async -> Bool {
        guard let state else { return true }
        if !isSaved(state) || running != nil { await sync() }
        return self.state.map(isSaved) ?? true
    }

    /// Signed out on purpose: the account's games leave the device.
    func signedOut() async {
        await stop()
        _ = storage.reset()
        await library.reload()
    }

    /// The account was deleted: the games on this device stay, as its own.
    func accountDeleted() async {
        await stop()
        storage.save(nil)
        library.dropMissingBooks()
    }

    private func stop() async {
        scheduled?.cancel()
        state = nil
        running?.cancel()
        await running?.value
        await saving?.value
    }

    private func isSaved(_ s: LibrarySync) -> Bool { s.pending(library.content).isEmpty && booksToSend(s).isEmpty }

    // MARK: Syncing

    private func schedule(after wait: Duration) {
        guard state != nil else { return }
        if running != nil { again = true; return }
        scheduled?.cancel()
        scheduled = Task { [weak self] in
            try? await Task.sleep(for: wait)
            guard !Task.isCancelled else { return }
            await self?.sync()
        }
    }

    /// One at a time; a call during a sync waits for it, and for the one that then follows if something changed.
    func sync() async {
        guard state != nil else { return }
        if let running { again = true; return await running.value }
        scheduled?.cancel()
        let task = Task {
            repeat {
                again = false
                await round()
            } while again && status == .saved && !Task.isCancelled
        }
        running = task
        await task.value
        running = nil
        if status == .waiting { schedule(after: retry) }
    }

    private func round() async {
        guard let account = state?.account else { return }
        status = .saving
        do {
            try await exchange(account)
            try await sendBooks(account)
            status = .saved
        } catch {
            Self.log.info("sync put off: \(String(describing: error), privacy: .private)")
            status = .waiting
        }
    }

    private func exchange(_ account: String) async throws {
        var pages: [LibraryPage] = []
        repeat {
            guard let since = pages.last?.revision ?? state?.revision else { throw CancellationError() }
            pages.append(try await remote.changes(since: since, games: library.games.count, account: account))
        } while pages.last?.more == true
        // From here to `saveState` nothing waits, so nothing changes under it.
        guard var merged = state, merged.account == account else { throw CancellationError() }
        library.apply(merged.receive(pages, into: library.content))
        state = merged
        saveState()
        for changes in merged.pending(library.content) {
            let reply = try await remote.send(changes, account: account)
            for r in reply.rejected { Self.log.error("not saved: \(r.kind, privacy: .public) \(r.message, privacy: .public)") }
            guard state?.account == account else { throw CancellationError() }
            state?.sent(changes, reply)
            saveState()
        }
    }

    /// Books the account may not have, so another device could not download them.
    private func booksToSend(_ s: LibrarySync) -> [String] {
        Set(library.index.fileNames).filter { name in
            BookFile.fingerprint(of: name).map { !s.savedBooks.contains($0) && !refusedBooks.contains($0) } ?? false && storage.hasFile(name)
        }.sorted()
    }

    private func sendBooks(_ account: String) async throws {
        guard let state, preparation.isAvailable else { return }
        let storage = storage
        for name in booksToSend(state) {
            guard let id = BookFile.fingerprint(of: name),
                  let pdf = await Task.detached(priority: .utility, operation: { try? Data(contentsOf: storage.url(for: name)) }).value else { continue }
            var tries = 0
            while true {
                do {
                    try await preparation.upload(pdf, id: id)
                    break
                } catch let e as ClaudeAPIError where [409, 413, 422].contains(e.status) {
                    refusedBooks.insert(id)
                    Self.log.error("book not saved: \(e.status, privacy: .public)")
                    break
                } catch let e as ClaudeAPIError where e.status == 429 && tries < 5 {
                    // Uploads are limited per minute: a whole library can take a few.
                    tries += 1
                    try await Task.sleep(for: .seconds(min(e.retryAfter ?? 20, 60)))
                }
            }
            guard self.state?.account == account else { throw CancellationError() }
            if !refusedBooks.contains(id) { self.state?.savedBooks.insert(id) }
            saveState()
        }
    }

    /// After the library: a crash in between only means comparing again. Off the main thread, in order.
    private func saveState() {
        guard let state else { return }
        let storage = storage, before = saving
        saving = Task.detached(priority: .utility) {
            await before?.value
            storage.save(state)
        }
    }

    /// Previews.
    func show(_ s: Status) { status = s }

    private static let log = Logger(subsystem: "app.ackshually.viewer", category: "sync")
}
