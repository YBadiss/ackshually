import XCTest
import AckshuallyCore
@testable import Ackshually

/// The library kept in the account (#141), device by device, against a fake server. The merge rules are Core's
/// (`LibrarySyncTests`).
@MainActor
final class SyncModelTests: XCTestCase {
    private let server = FakeLibraryServer()
    private let books = ServerBooks()
    private let me = SignedIn(account: Account(id: "me", email: "me@example.com"), refreshToken: "r")

    /// One phone: its files, its library and its sync.
    @MainActor
    private final class Phone {
        let storage: InMemoryLibraryStorage
        let remote: ScriptedLibraryRemote
        let credentials: InMemoryCredentials
        let library: LibraryModel
        let sync: SyncModel
        let account: AccountModel
        private var following: Task<Void, Never>?

        init(_ server: FakeLibraryServer?, books: ServerBooks, signedIn: SignedIn?, storage: InMemoryLibraryStorage? = nil) {
            self.storage = storage ?? InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
                .appending(path: "sync-\(UUID().uuidString)", directoryHint: .isDirectory))
            remote = ScriptedLibraryRemote(server)
            credentials = AuthRouteStub.credentials(signedIn)
            let d = AppDependencies.inMemory(credentials: credentials, library: self.storage, remote: remote, providers: ScriptedProviders(),
                                             preparation: ScriptedPreparation(available: true, books: books))
            library = LibraryModel(dependencies: d)
            sync = SyncModel(library: library, dependencies: d, delay: .milliseconds(20), retry: .milliseconds(50))
            account = AccountModel(dependencies: d, sync: sync)
        }

        func start() { following = Task { await sync.follow() } }
        func stop() { following?.cancel() }

        @discardableResult
        func add(_ title: String) throws -> String {
            let picked = URL.temporaryDirectory.appending(path: "\(UUID().uuidString).pdf")
            // Drawn anew each time, so every game has a PDF of its own.
            try FixtureRulebook.write(to: picked)
            var data = try Data(contentsOf: picked)
            data.append(Data("\n% \(title)".utf8))
            let name = BookFile.name(fingerprint: RulebookServer.id(of: data))
            XCTAssertTrue(storage.store(data, as: name))
            var content = library.content
            let id = LibraryConversion.newGameID()
            content.games.append(LibraryEntry(id: id, title: title, added: .now, lastOpened: .now, books: [LibraryBook(fileName: name, title: title)]))
            library.apply(content)
            library.setPlayLanguage(id, "en")
            return id
        }

        /// A question asked about the game, and answered.
        func answer(_ id: String) throws {
            let game = try XCTUnwrap(library.game(id))
            library.sessions.record(.answered(SessionTurn(question: batteryQuestion, answer: battery, rawAssistantText: "{}",
                                                          books: game.booksInPlay.map(\.fileName))), in: UUID(), of: game)
        }

        var titles: Set<String> { Set(library.games.map(\.title)) }
    }

    override func setUp() async throws { AuthRouteStub.state.withLock { $0 = .init() } }

    private func until(_ what: String, _ done: () -> Bool) async {
        for _ in 0..<400 where !done() { try? await Task.sleep(for: .milliseconds(10)) }
        XCTAssertTrue(done(), what)
    }

    /// A phone just signed in: the list has its covers before any book is downloaded.
    func testCoversShowBeforeTheBooksAreHere() async throws {
        let old = Phone(server, books: books, signedIn: me)
        try old.add("Root")
        old.start()
        await until("saved") { old.sync.status == .saved && self.books.ids.count == 1 }

        let new = Phone(server, books: books, signedIn: me)
        new.start()
        await until("listed") { new.titles == ["Root"] }
        let entry = try XCTUnwrap(new.library.games.first), file = try XCTUnwrap(entry.coverBook?.fileName)
        books.offline = true
        await new.library.loadCover(for: entry, pixelWidth: 132, scale: 3)
        XCTAssertNil(new.library.covers[file])

        books.offline = false
        await new.library.resumeDownloads()
        XCTAssertNotNil(new.library.covers[file], "asked again when the app comes back")
        XCTAssertFalse(new.storage.hasFile(file), "the book itself still waits for the game to be opened")

        // The next launch, with no network.
        new.stop()
        await until("kept") { new.storage.loadSync() != nil }
        books.offline = true
        let again = Phone(nil, books: books, signedIn: me, storage: new.storage)
        await again.library.load()
        await again.library.loadCover(for: entry, pixelWidth: 132, scale: 3)
        XCTAssertNotNil(again.library.covers[file], "kept on the phone")

        await again.sync.signedOut()
        let kept = await again.storage.smallCover(fileName: file)
        XCTAssertNil(kept, "signing out leaves no cover behind")
    }

    /// The app left while an open game's books were downloading.
    func testACutDownloadStartsOverWhenTheAppComesBack() async throws {
        let old = Phone(server, books: books, signedIn: me)
        let game = try old.add("Root")
        old.start()
        await until("saved") { old.sync.status == .saved && self.books.ids.count == 1 }

        let new = Phone(server, books: books, signedIn: me)
        new.start()
        await until("listed") { new.titles == ["Root"] }
        let file = try XCTUnwrap(new.library.games.first?.coverBook?.fileName)
        new.library.navigationPath = [.game(game)]
        await until("open") { new.library.current != nil }
        try FileManager.default.removeItem(at: new.storage.url(for: file))
        books.offline = true
        await new.library.resumeDownloads()
        XCTAssertFalse(new.storage.hasFile(file))
        books.offline = false
        await new.library.resumeDownloads()
        XCTAssertTrue(new.storage.hasFile(file))
    }

    /// The server gives Chess to an account without games, unless the phone signing in brings some.
    func testANewAccountGetsChessUnlessThePhoneBringsGames() async throws {
        let chess: FakeLibraryServer.Item = [
            "id": StarterGame.id, "title": "Chess", "added": "2026-12-28T10:00:00.000Z", "lastOpened": "2026-12-28T10:00:00.000Z",
            "deleted": false, "books": [["id": String(repeating: "c", count: 64), "title": "The Rules of Chess", "role": "core", "ticked": true, "language": "en"]],
        ]
        server.starter = chess
        let new = Phone(server, books: books, signedIn: me)
        new.start()
        await until("Chess is there") { new.titles == ["Chess"] }
        XCTAssertEqual(new.library.games.first?.isUntouchedStarter, true)
        new.library.delete(new.library.games)
        await until("deleted") { self.server.items[StarterGame.id]?["deleted"] as? Bool == true }
        await new.sync.sync()
        XCTAssertEqual(new.titles, [], "it doesn't come back")

        let other = FakeLibraryServer()
        other.starter = chess
        let old = Phone(other, books: books, signedIn: me)
        try old.add("Root")
        old.start()
        await until("saved") { old.sync.status == .saved && !other.items.isEmpty }
        XCTAssertEqual(old.titles, ["Root"])
    }

    func testGamesFromBeforeTheAccountJoinItAndReachANewPhone() async throws {
        let old = Phone(server, books: books, signedIn: me)
        let game = try old.add("Root")
        try old.answer(game)
        old.start()
        await until("saved") { old.sync.status == .saved && self.server.items.count == 3 }
        XCTAssertEqual(books.ids.count, 1)

        let new = Phone(server, books: books, signedIn: me)
        new.start()
        await until("the game is there") { new.titles == ["Root"] }
        let file = try XCTUnwrap(new.library.games.first?.books.first?.fileName)
        XCTAssertFalse(new.storage.hasFile(file), "downloaded when it's needed")
        new.library.navigationPath = [.game(game)]
        await until("it opens") { new.library.current != nil }
        XCTAssertEqual(new.library.current?.session.answer?.question, batteryQuestion, "on the other phone's last answer")
        XCTAssertTrue(new.storage.hasFile(file))
        old.stop(); new.stop()
    }

    func testOpeningAGameOfflineSaysWhy() async throws {
        let old = Phone(server, books: books, signedIn: me)
        let game = try old.add("Root")
        await old.sync.follow(once: true)
        let new = Phone(server, books: books, signedIn: me)
        await new.sync.follow(once: true)
        books.offline = true
        new.library.navigationPath = [.game(game)]
        await until("an error") { new.library.error != nil }
        XCTAssertEqual(new.library.error, "Couldn't download the rulebooks of Root. Check your connection and try again.")
        XCTAssertNil(new.library.opening)
    }

    func testChangesOfflineGoOnceBack() async throws {
        let phone = Phone(server, books: books, signedIn: me)
        phone.start()
        await until("in step") { phone.sync.status == .saved }
        phone.remote.server = nil
        let game = try phone.add("Azul")
        await until("waiting") { phone.sync.status == .waiting }
        XCTAssertEqual(phone.titles, ["Azul"], "nothing waits for the server")
        phone.remote.server = server
        await until("sent by itself") { self.server.items[game] != nil && phone.sync.status == .saved }
        phone.library.deleteGame(game)
        await until("deleted there too") { self.server.items[game]?["deleted"] as? Bool == true }
        phone.stop()
    }

    func testAGameDeletedElsewhereLeavesWithItsFileAndItsViewer() async throws {
        let a = Phone(server, books: books, signedIn: me)
        let game = try a.add("Root")
        a.library.navigationPath = [.game(game)]
        XCTAssertNotNil(a.library.current)
        let file = a.library.games[0].books[0].fileName
        await a.sync.follow(once: true)
        let b = Phone(server, books: books, signedIn: me)
        await b.sync.follow(once: true)
        b.library.deleteGame(game)
        await b.sync.sync()
        await a.sync.sync()
        XCTAssertTrue(a.library.games.isEmpty)
        XCTAssertTrue(a.library.path.isEmpty)
        XCTAssertNil(a.library.current)
        await until("the PDF goes") { !a.storage.hasFile(file) }
    }

    // MARK: Signing out, other accounts

    func testSigningOutSavesThenEmptiesThePhone() async throws {
        let phone = Phone(server, books: books, signedIn: me)
        await phone.sync.follow(once: true)
        let game = try phone.add("Root")
        await phone.account.signOut(.here)
        XCTAssertNil(phone.credentials.sessions.accounts.account)
        XCTAssertNotNil(server.items[game], "sent first")
        XCTAssertTrue(phone.library.games.isEmpty)
        XCTAssertNil(phone.storage.loadSync())
    }

    func testSigningOutOfflineAsksBeforeLosingChanges() async throws {
        let phone = Phone(server, books: books, signedIn: me)
        await phone.sync.follow(once: true)
        phone.remote.server = nil
        try phone.add("Root")
        await phone.account.signOut(.here)
        XCTAssertEqual(phone.account.content.signOutLosesChanges, .here)
        XCTAssertNotNil(phone.credentials.sessions.accounts.account)
        phone.account.keepSignedIn()
        XCTAssertEqual(phone.titles, ["Root"])
        await phone.account.signOut(.here, losingChanges: true)
        XCTAssertNil(phone.credentials.sessions.accounts.account)
        XCTAssertTrue(phone.library.games.isEmpty)
    }

    /// The server ended the sign-in, then someone else signs in: they don't see, nor get, the first one's games.
    func testAnotherAccountStartsWithItsOwnLibrary() async throws {
        let mine = Phone(server, books: books, signedIn: me)
        await mine.sync.follow(once: true)
        mine.remote.server = nil
        try mine.add("Never sent")
        await mine.sync.sync()

        let theirs = FakeLibraryServer()
        let other = Phone(theirs, books: ServerBooks(), signedIn: SignedIn(account: Account(id: "other", email: "o@example.com"), refreshToken: "o"), storage: mine.storage)
        await other.sync.follow(once: true)
        XCTAssertTrue(other.library.games.isEmpty)
        XCTAssertEqual(theirs.items.count, 0)

        let back = Phone(server, books: books, signedIn: me, storage: mine.storage)
        await back.sync.follow(once: true)
        XCTAssertEqual(back.titles, ["Never sent"])
        XCTAssertEqual(server.items.count, 1, "sent now")
    }

    func testDeletingTheAccountKeepsTheGamesHere() async throws {
        let phone = Phone(server, books: books, signedIn: AuthRouteStub.signedIn)
        try phone.add("Root")
        await phone.sync.follow(once: true)
        await phone.account.delete()
        XCTAssertNil(phone.credentials.sessions.accounts.account)
        XCTAssertEqual(phone.titles, ["Root"])
        XCTAssertNil(phone.storage.loadSync())
    }
}
