import Foundation

/// A rulebook PDF the server found on the web for a game (`POST /v1/rulebooks/find`, `Server/src/find/finder.ts`). The
/// server keeps the file for a while, only for whoever searched.
public struct FoundRulebook: Codable, Hashable, Identifiable, Sendable {
    /// The sha256 of the PDF.
    public var id: String
    public var title: String
    /// "ledergames.com".
    public var site: String
    public var pages: Int
    /// ISO 639-1, "multi", or nil when its first pages don't say.
    public var language: String?
    /// Its place in the search: they arrive as they're ready.
    public var rank: Int

    public init(id: String, title: String, site: String, pages: Int, language: String? = nil, rank: Int) {
        self.id = id
        self.title = title
        self.site = site
        self.pages = pages
        self.language = language
        self.rank = rank
    }
}

public extension RulebookServer {
    /// The rulebooks of `game` in the player's `language`, each as soon as the server has opened it. Throws a
    /// `ClaudeAPIError` (code `daily_limit`, `search_failed`…) or a `URLError` when it's cut off half-way.
    func find(_ game: String, language: String) -> AsyncThrowingStream<FoundRulebook, Error> {
        AsyncThrowingStream { c in
            let task = Task {
                do {
                    var req = request("v1/rulebooks/find", method: "POST")
                    req.setValue("application/json", forHTTPHeaderField: "content-type")
                    req.httpBody = try JSONEncoder().encode(["game": game, "language": language])
                    let (bytes, response) = try await authorized(req) { try await session.bytes(for: $0) }
                    guard (response as? HTTPURLResponse)?.statusCode == 200 else {
                        var body = ""
                        for try await line in bytes.lines { body += line }
                        return try Self.check(Data(body.utf8), response)
                    }
                    var isDone = false
                    for try await line in bytes.lines {
                        struct Event: Decodable { var type: String }
                        let data = Data(line.utf8)
                        switch try JSONDecoder().decode(Event.self, from: data).type {
                        case "found": c.yield(try JSONDecoder().decode(FoundRulebook.self, from: data))
                        case "done": isDone = true
                        case "error": throw ClaudeAPIError(status: 0, body: line)
                        default: break
                        }
                    }
                    guard isDone else { throw URLError(.networkConnectionLost) }
                    c.finish()
                } catch {
                    c.finish(throwing: error)
                }
            }
            c.onTermination = { _ in task.cancel() }
        }
    }

    /// A picture (JPEG) of a found rulebook's first page: for a row, or `large` to read it.
    func foundPage(id: String, large: Bool) async throws -> Data { try await found("GET", "\(id)/\(large ? 1 : 0)") }

    /// The found PDF as it was on the web.
    func foundPDF(id: String) async throws -> Data {
        let pdf = try await found("GET", "\(id)/pdf")
        guard Self.id(of: pdf) == id else { throw URLError(.cannotDecodeContentData) }
        return pdf
    }

    /// Adds it to the person's books on the server, as if they had uploaded it. Returns its language when known.
    func keepFound(id: String) async throws -> String? {
        struct Reply: Decodable { var language: String? }
        return try JSONDecoder().decode(Reply.self, from: try await found("POST", id)).language
    }

    private func found(_ method: String, _ path: String) async throws -> Data {
        let (data, response) = try await authorized(request("v1/rulebooks/found/\(path)", method: method)) { try await session.data(for: $0) }
        try Self.check(data, response)
        return data
    }
}
