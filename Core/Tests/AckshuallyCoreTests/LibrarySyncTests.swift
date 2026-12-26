import XCTest
@testable import AckshuallyCore

/// Two devices and a server (#141). `FakeLibrary` keeps the rules of `Server/src/library.ts`; `testAgainstTheServer`
/// runs the same exchange with the real one when it's given (`SYNC_TEST_SERVER`, `SYNC_TEST_TOKEN`).
final class LibrarySyncTests: XCTestCase {
    private let server = FakeLibrary()
    private var a = Device()
    private var b = Device()
    private let t0 = Date(timeIntervalSince1970: 1_800_000_000.4)

    // MARK: A new device

    func testANewDeviceGetsEverything() throws {
        let game = a.addGame("Root", books: [book("a"), book("b", .addOn)], at: t0)
        let session = a.start(game, at: t0 + 10)
        a.ask("Can I move twice?", in: session, of: game, at: t0 + 20)
        a.rate(true, in: session, of: game)
        try sync(&a)
        try sync(&b)
        XCTAssertEqual(b.content.games.map(\.title), ["Root"])
        XCTAssertEqual(b.content.games[0].books, a.content.games[0].books)
        let turn = try XCTUnwrap(b.content.logs[game]?.session(session)?.turns.first)
        XCTAssertEqual([turn.question, turn.answer.verdict, turn.rawAssistantText], ["Can I move twice?", "Yes", "{}"])
        XCTAssertEqual(turn.rating, true)
        XCTAssertEqual(turn.answer.steps.first?.evidence.first?.box, NormalizedBox(x: 0.1, y: 0.25, w: 1 / 3, h: 0.5))
        // In step: nothing left to send, either way, also once saved to disk and read again.
        for d in [a, b] {
            XCTAssertEqual(d.sync.pending(d.content).count, 0)
            XCTAssertEqual(try LibrarySync(data: d.sync.data()).pending(d.content).count, 0)
        }
    }

    func testTheSampleStaysOnTheDevice() throws {
        a.content.games.append(LibraryEntry(fileName: "power-plant-rush.pdf", title: "Sample", added: t0, lastOpened: t0))
        try sync(&a)
        XCTAssertEqual(server.items.count, 0)
        XCTAssertEqual(a.content.games.count, 1)
    }

    // MARK: Two devices

    func testBothKeepWhatEachAdded() throws {
        let game = try sharedGame()
        a.addGame("Catan", books: [book("c")], at: t0)
        b.addGame("Azul", books: [book("d")], at: t0)
        let s = try XCTUnwrap(b.content.logs[game]?.ongoing?.id)
        a.ask("From A", in: s, of: game, at: t0 + 30)
        b.ask("From B", in: s, of: game, at: t0 + 31)
        try settle()
        for d in [a, b] {
            XCTAssertEqual(Set(d.content.games.map(\.title)), ["Root", "Catan", "Azul"])
            XCTAssertEqual(d.content.logs[game]?.session(s)?.turns.map(\.question), ["From A", "From B"])
        }
    }

    func testAChangeOfEachFieldIsKept() throws {
        let game = try sharedGame()
        a.edit(game) { $0.title = "Root!" }
        b.edit(game) { $0.playLanguage = "fr"; $0.lastOpened = self.t0 + 500 }
        try settle()
        for d in [a, b] {
            let g = try XCTUnwrap(d.content.games.first)
            XCTAssertEqual([g.title, g.playLanguage], ["Root!", "fr"])
            XCTAssertEqual(g.lastOpened, (t0 + 500).wholeSeconds)
        }
        a.edit(game) { $0.playLanguage = nil }
        try settle()
        XCTAssertNil(b.content.games[0].playLanguage)
    }

    func testTheLastRenameTheServerGetsWins() throws {
        let game = try sharedGame()
        a.edit(game) { $0.title = "A's" }
        b.edit(game) { $0.title = "B's" }
        try sync(&a); try sync(&b); try sync(&a)
        XCTAssertEqual([a, b].map { $0.content.games[0].title }, ["B's", "B's"])
    }

    func testDeletingWinsOverUsingIt() throws {
        let game = try sharedGame()
        a.delete(game)
        b.edit(game) { $0.lastOpened = self.t0 + 900 }
        try settle()
        XCTAssertTrue(a.content.games.isEmpty)
        XCTAssertTrue(b.content.games.isEmpty)
        XCTAssertNil(b.content.logs[game])
    }

    // MARK: Undo, damage, interruptions

    func testUndoBringsAGameBackOnBoth() throws {
        let game = try sharedGame()
        let before = a.content
        a.delete(game)
        // Undone before it was sent, then after.
        a.content = before
        try settle()
        XCTAssertEqual(b.content.games.count, 1)
        a.delete(game)
        try settle()
        XCTAssertEqual(b.content.games.count, 0)
        a.content = before
        try settle()
        XCTAssertEqual(a.content.games.count, 1)
        XCTAssertEqual(b.content.games.count, 1)
        XCTAssertEqual(b.content.logs[game]?.sessions.count, 1)
    }

    func testALibraryLostOnTheDeviceComesBack() throws {
        let game = try sharedGame()
        a.content = LibraryContent()
        try sync(&a)
        XCTAssertEqual(a.content.games.map(\.id), [game])
        XCTAssertEqual(a.content.logs[game]?.sessions.count, 1)
        XCTAssertFalse(try XCTUnwrap(server.items[game]?["deleted"] as? Bool))
    }

    func testALostReplyChangesNothing() throws {
        let game = a.addGame("Root", books: [book("a")], at: t0)
        a.start(game, at: t0)
        for c in a.sync.pending(a.content) { _ = try server.apply(c) }
        a.edit(game) { $0.title = "Renamed since" }
        try settle()
        XCTAssertEqual([a, b].map { $0.content.games.map(\.title) }, [["Renamed since"], ["Renamed since"]])
        XCTAssertEqual(server.items.count, 2)
    }

    /// An edit made while the request is on its way is sent next time, and the server's echo doesn't undo it.
    func testAnEditDuringASendIsKept() throws {
        let game = try sharedGame()
        a.edit(game) { $0.title = "First" }
        let sending = a.sync.pending(a.content)
        a.edit(game) { $0.title = "Second" }
        for c in sending { a.sync.sent(c, try server.apply(c)) }
        try settle()
        XCTAssertEqual([a, b].map { $0.content.games[0].title }, ["Second", "Second"])
    }

    func testSessionsEndedAndResumedGoTogether() throws {
        let game = try sharedGame()
        let first = try XCTUnwrap(a.content.logs[game]?.ongoing?.id)
        let second = a.start(game, at: t0 + 100)
        try settle()
        XCTAssertEqual(b.content.logs[game]?.ongoing?.id, second)
        a.content.logs[game]?.resume(first, at: t0 + 200)
        try settle()
        XCTAssertEqual(b.content.logs[game]?.ongoing?.id, first)
        XCTAssertNotNil(b.content.logs[game]?.session(second)?.ended)
    }

    func testARefusedItemIsNotSentAgainUntilItChanges() throws {
        let game = a.addGame("Bad", books: [book("a")], at: t0)
        a.addGame("Good", books: [book("b")], at: t0)
        server.refuses = { $0["title"] as? String == "Bad" }
        try sync(&a)
        XCTAssertEqual(server.items.count, 1)
        XCTAssertEqual(a.sync.pending(a.content).count, 0)
        XCTAssertEqual(a.content.games.count, 2)
        a.edit(game) { $0.title = "Better" }
        try sync(&a)
        XCTAssertEqual(server.items.count, 2)
    }

    func testABigLibraryGoesInSeveralRequests() throws {
        let game = a.addGame("Root", books: [book("a")], at: t0)
        let s = a.start(game, at: t0)
        for i in 0..<900 { a.ask("Q\(i)", in: s, of: game, at: t0 + Double(i)) }
        XCTAssertEqual(a.sync.pending(a.content).count, 3)
        try settle()
        XCTAssertEqual(b.content.logs[game]?.session(s)?.turns.map(\.question), (0..<900).map { "Q\($0)" })
    }

    func testAnItemFromANewerVersionDoesNotBlockTheOthers() throws {
        let page = Data(#"{"games":[{"id":"x","surprise":1}],"sessions":[],"turns":[],"revision":4,"more":false}"#.utf8)
        var sync = LibrarySync(account: "me")
        let now = sync.receive([try SyncFields.decoder().decode(LibraryPage.self, from: page)], into: LibraryContent())
        XCTAssertEqual(now, LibraryContent())
        XCTAssertEqual(sync.revision, 4)
    }

    // MARK: The real server

    func testAgainstTheServer() async throws {
        let env = ProcessInfo.processInfo.environment
        guard let url = env["SYNC_TEST_SERVER"].flatMap(URL.init), let token = env["SYNC_TEST_TOKEN"] else { throw XCTSkip("no server given") }
        let real = LibraryServer(RulebookServer(baseURL: url, token: token))
        func sync(_ d: inout Device) async throws {
            var pages: [LibraryPage] = []
            repeat { pages.append(try await real.changes(since: pages.last?.revision ?? d.sync.revision)) } while pages.last!.more
            d.content = d.sync.receive(pages, into: d.content)
            for c in d.sync.pending(d.content) {
                let reply = try await real.send(c)
                XCTAssertEqual(reply.rejected.map(\.message), [])
                d.sync.sent(c, reply)
            }
        }
        let game = a.addGame("Root", books: [book("a"), book("b", .addOn)], at: t0)
        let session = a.start(game, at: t0 + 10)
        for i in 0..<450 { a.ask("Q\(i) 🐀", in: session, of: game, at: t0 + 20 + Double(i)) }
        a.rate(true, in: session, of: game)
        try await sync(&a); try await sync(&b)
        b.edit(game) { $0.title = "Root!"; $0.playLanguage = "fr" }
        b.rate(nil, in: session, of: game)
        let second = b.start(game, at: t0 + 1000)
        try await sync(&b); try await sync(&a)
        // As saved on disk (whole seconds).
        XCTAssertEqual(try LibraryIndex(entries: a.content.games).data(), try LibraryIndex(entries: b.content.games).data())
        XCTAssertEqual(try a.content.logs[game]?.data(), try b.content.logs[game]?.data())
        XCTAssertEqual(a.content.logs[game]?.ongoing?.id, second)
        for d in [a, b] { XCTAssertEqual(d.sync.pending(d.content).count, 0) }
        a.delete(game)
        try await sync(&a); try await sync(&b)
        XCTAssertTrue(b.content.games.isEmpty)
    }

    // MARK: Helpers

    /// A game with an open session, on both devices.
    private func sharedGame() throws -> String {
        let game = a.addGame("Root", books: [book("a"), book("b", .addOn)], at: t0)
        a.start(game, at: t0 + 10)
        try settle()
        return game
    }

    private func settle() throws { try sync(&a); try sync(&b); try sync(&a) }

    private func sync(_ d: inout Device) throws {
        var pages: [LibraryPage] = []
        repeat { pages.append(try server.changes(since: pages.last?.revision ?? d.sync.revision)) } while pages.last!.more
        d.content = d.sync.receive(pages, into: d.content)
        for c in d.sync.pending(d.content) { d.sync.sent(c, try server.apply(c)) }
    }

    private func book(_ letter: Character, _ role: BookRole = .core) -> LibraryBook {
        LibraryBook(fileName: String(repeating: letter, count: 64) + ".pdf", title: "Book \(letter)", role: role)
    }
}

private struct Device {
    var content = LibraryContent()
    var sync = LibrarySync(account: "me")

    @discardableResult
    mutating func addGame(_ title: String, books: [LibraryBook], at date: Date) -> String {
        let id = LibraryConversion.newGameID()
        content.games.append(LibraryEntry(id: id, title: title, added: date, lastOpened: date, books: books))
        return id
    }

    @discardableResult
    mutating func start(_ game: String, at date: Date) -> UUID {
        let books = content.games.first { $0.id == game }!.books
        return content.logs[game, default: SessionLog(gameID: game)].start(books: books, at: date).id
    }

    mutating func ask(_ question: String, in session: UUID, of game: String, at date: Date) {
        let answer = Answer(restatedQuestion: question, verdict: "Yes", confidence: .stated, steps: [
            Step(title: "Rule", text: "Because.", evidence: [Evidence(page: 2, quote: "“twice”", box: NormalizedBox(x: 0.1, y: 0.25, w: 1 / 3, h: 0.5))]),
        ])
        let books = content.logs[game]!.session(session)!.books.map(\.fileName)
        content.logs[game]?.record(SessionTurn(asked: date, question: question, answer: answer, rawAssistantText: "{}", books: books, model: "m",
                                               usage: TokenUsage(inputTokens: 3)), in: session)
    }

    mutating func rate(_ rating: Bool?, in session: UUID, of game: String) {
        let turn = content.logs[game]!.session(session)!.turns[0].id
        content.logs[game]?.rate(turn, rating, in: session)
    }

    mutating func edit(_ game: String, _ change: (inout LibraryEntry) -> Void) {
        change(&content.games[content.games.firstIndex { $0.id == game }!])
    }

    mutating func delete(_ game: String) {
        content.games.removeAll { $0.id == game }
        content.logs[game] = nil
        sync.delete([game])
    }
}

/// `Server/src/library.ts` in short: patches by field, a revision per changed item, one open session per game, 100 a page.
private final class FakeLibrary {
    typealias Item = [String: Any]
    var items: [String: Item] = [:]
    var kinds: [String: String] = [:]
    var revisions: [String: Int] = [:]
    var revision = 0
    var refuses: (Item) -> Bool = { _ in false }

    func apply(_ changes: LibraryChanges) throws -> LibraryChanges.Reply {
        let body = try JSONSerialization.jsonObject(with: changes.body) as! [String: [Item]]
        var rejected: [Item] = []
        for kind in ["games", "sessions", "turns"] {
            for patch in body[kind]! {
                let id = patch["id"] as! String
                if refuses(patch) { rejected.append(["kind": kind, "id": id, "reason": "invalid", "message": "no"]); continue }
                var item = items[id] ?? ["deleted": false]
                for (k, v) in patch where !(k == "lastOpened" && (item[k] as? String ?? "") > v as! String) { item[k] = v }
                put(id, kind, item)
            }
        }
        for game in Set(body["sessions"]!.compactMap { items[$0["id"] as! String]?["game"] as? String }) {
            let open = items.values.filter { $0["game"] as? String == game && ($0["ended"] ?? NSNull()) is NSNull }.sorted { ($0["started"] as! String) < ($1["started"] as! String) }
            for (s, next) in zip(open, open.dropFirst()) {
                var s = s
                s["ended"] = next["started"]
                put(s["id"] as! String, "sessions", s)
            }
        }
        return try JSONDecoder().decode(LibraryChanges.Reply.self, from: JSONSerialization.data(withJSONObject: ["revision": revision, "rejected": rejected]))
    }

    private func put(_ id: String, _ kind: String, _ item: Item) {
        guard (items[id] as NSDictionary?) != item as NSDictionary else { return }
        items[id] = item
        kinds[id] = kind
        revision += 1
        revisions[id] = revision
    }

    func changes(since: Int) throws -> LibraryPage {
        let new = revisions.filter { $0.value > since }.sorted { $0.value < $1.value }
        let page = new.prefix(100)
        var out: Item = ["games": [], "sessions": [], "turns": [], "more": new.count > page.count, "revision": page.last?.value ?? revision]
        for kind in ["games", "sessions", "turns"] { out[kind] = page.filter { kinds[$0.key] == kind }.map { items[$0.key]! } }
        return try SyncFields.decoder().decode(LibraryPage.self, from: JSONSerialization.data(withJSONObject: out))
    }
}
