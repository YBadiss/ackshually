import Foundation

/// `Server/src/library.ts` in short: patches by field, a revision per changed item, one open session per game, 100 a page.
/// For Core's tests and the app's.
public final class FakeLibraryServer: @unchecked Sendable {
    public typealias Item = [String: Any]
    private let lock = NSLock()
    public private(set) var items: [String: Item] = [:]
    private var kinds: [String: String] = [:]
    private var revisions: [String: Int] = [:]
    private var revision = 0
    public var refuses: (Item) -> Bool = { _ in false }

    /// Given to an account without games the first time it's read (`starter.ts`); nil: a server that gives nothing.
    public var starter: Item?
    private var decided = false

    public init() {}

    public func apply(_ changes: LibraryChanges) throws -> LibraryChanges.Reply {
        lock.lock()
        defer { lock.unlock() }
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

    public func changes(since: Int, games: Int = 0) throws -> LibraryPage {
        lock.lock()
        defer { lock.unlock() }
        if !decided, let starter, games == 0, !kinds.values.contains("games") { put(StarterGame.id, "games", starter) }
        decided = true
        let new = revisions.filter { $0.value > since }.sorted { $0.value < $1.value }
        let page = new.prefix(100)
        var out: Item = ["games": [], "sessions": [], "turns": [], "more": new.count > page.count, "revision": page.last?.value ?? revision]
        for kind in ["games", "sessions", "turns"] { out[kind] = page.filter { kinds[$0.key] == kind }.map { items[$0.key]! } }
        return try SyncFields.decoder().decode(LibraryPage.self, from: JSONSerialization.data(withJSONObject: out))
    }
}
