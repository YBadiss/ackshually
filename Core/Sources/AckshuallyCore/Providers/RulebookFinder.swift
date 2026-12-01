import Foundation

/// One book Find Online found (#57): a row of the server's `POST /v1/rulebooks/search` (`Server/src/find/rows.ts`).
/// The server has already checked it: an official site's PDF, or a link (BoardGameGeek, a publisher's page).
public struct FoundRulebook: Codable, Equatable, Sendable, Identifiable {
    /// The base game ("Root", also on Riverfolk's rules); nil from an older server.
    public var game: String?
    public var title: String
    public var role: BookRole
    public var url: URL
    public var sourceDomain: String
    public var version: String?
    public var language: String?
    public var isOfficial: Bool
    /// False: a newer version of this book exists (the note says which).
    public var isCurrent: Bool
    /// A PDF the server can fetch; false: a page to open in Safari.
    public var downloadable: Bool
    public var note: String?

    public var id: String { url.absoluteString }

    /// Ticked by default: official, current and a PDF.
    public var isSuggested: Bool { isOfficial && isCurrent && downloadable }

    public init(game: String? = nil, title: String, role: BookRole, url: URL, sourceDomain: String, version: String? = nil,
                language: String? = nil, isOfficial: Bool = true, isCurrent: Bool = true, downloadable: Bool = true, note: String? = nil) {
        self.game = game
        self.title = title
        self.role = role
        self.url = url
        self.sourceDomain = sourceDomain
        self.version = version
        self.language = language
        self.isOfficial = isOfficial
        self.isCurrent = isCurrent
        self.downloadable = downloadable
        self.note = note
    }

    private enum CodingKeys: String, CodingKey {
        case game, title, role, url, sourceDomain, version, language, isOfficial, isCurrent, downloadable, note
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        game = try c.decodeIfPresent(String.self, forKey: .game)
        title = try c.decode(String.self, forKey: .title)
        role = try c.decode(String.self, forKey: .role) == "add_on" ? .addOn : .core
        url = try c.decode(URL.self, forKey: .url)
        sourceDomain = try c.decodeIfPresent(String.self, forKey: .sourceDomain) ?? url.host() ?? ""
        version = try c.decodeIfPresent(String.self, forKey: .version)
        language = try c.decodeIfPresent(String.self, forKey: .language)
        isOfficial = try c.decodeIfPresent(Bool.self, forKey: .isOfficial) ?? false
        isCurrent = try c.decodeIfPresent(Bool.self, forKey: .isCurrent) ?? true
        downloadable = try c.decodeIfPresent(Bool.self, forKey: .downloadable) ?? false
        note = try c.decodeIfPresent(String.self, forKey: .note)
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encodeIfPresent(game, forKey: .game)
        try c.encode(title, forKey: .title)
        try c.encode(role == .addOn ? "add_on" : "core", forKey: .role)
        try c.encode(url, forKey: .url)
        try c.encode(sourceDomain, forKey: .sourceDomain)
        try c.encodeIfPresent(version, forKey: .version)
        try c.encodeIfPresent(language, forKey: .language)
        try c.encode(isOfficial, forKey: .isOfficial)
        try c.encode(isCurrent, forKey: .isCurrent)
        try c.encode(downloadable, forKey: .downloadable)
        try c.encodeIfPresent(note, forKey: .note)
    }
}

/// What a search streams.
public enum FindEvent: Equatable, Sendable {
    /// Searching the web for `detail`, or reading a page on `detail` (a host).
    case searching(String)
    case reading(String)
    case found(FoundRulebook)
    /// The search finished with `rows` rows.
    case done(rows: Int)
}

public struct FindError: Error, Equatable, Sendable, CustomStringConvertible {
    /// Short, in English (the server's): the fallback when the app doesn't know `code`.
    public var message: String
    /// The server's stable code for it (`search_stopped`, `not_pdf`…), which the app shows in its own language (#102).
    public var code: String?
    /// What the code's text needs (`game`, `maxMB`, `status`).
    public var params: [String: String]
    /// The site refuses downloads that aren't a person's: the link still opens in Safari.
    public var openInBrowser: Bool

    public init(_ message: String, code: String? = nil, params: [String: String] = [:], openInBrowser: Bool = false) {
        self.message = message
        self.code = code
        self.params = params
        self.openInBrowser = openInBrowser
    }

    public var description: String { message }
}

/// The server's NDJSON lines → `FindEvent`s. A line that isn't valid JSON, or a row that doesn't decode, is skipped
/// (the rest of the search still shows); an `error` line ends the search.
public struct FindLineParser: Sendable {
    /// A server event's `params` as strings (numbers too: they only fill in text).
    static func params(_ value: Any?) -> [String: String] {
        guard let d = value as? [String: Any] else { return [:] }
        return d.mapValues { v in (v as? String) ?? (v as? NSNumber)?.stringValue ?? "\(v)" }
    }

    public private(set) var skipped = 0
    public private(set) var finished = false

    public init() {}

    public mutating func parse(_ line: String) throws -> FindEvent? {
        let trimmed = line.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return nil }
        guard let obj = try? JSONSerialization.jsonObject(with: Data(trimmed.utf8)) as? [String: Any],
              let type = obj["type"] as? String else {
            skipped += 1
            return nil
        }
        switch type {
        case "progress":
            let detail = obj["detail"] as? String ?? ""
            return obj["stage"] as? String == "read" ? .reading(detail) : .searching(detail)
        case "row":
            guard let row = obj["row"], let data = try? JSONSerialization.data(withJSONObject: row),
                  let found = try? JSONDecoder().decode(FoundRulebook.self, from: data) else {
                skipped += 1
                return nil
            }
            return .found(found)
        case "done":
            finished = true
            return .done(rows: obj["rows"] as? Int ?? 0)
        case "error":
            throw FindError(obj["message"] as? String ?? "The search stopped early. Try again.", code: obj["code"] as? String ?? "search_stopped",
                            params: Self.params(obj["params"]))
        default:
            return nil
        }
    }
}

/// A book the server downloaded for a ticked row: stored there by `id` (its sha256), so asking about it later needs
/// no upload; `data` is kept in the library.
public struct FetchedRulebook: Sendable, Equatable {
    public var id: String
    public var pages: Int
    public var data: Data

    public init(id: String, pages: Int, data: Data) {
        self.id = id
        self.pages = pages
        self.data = data
    }
}

extension RulebookServer {
    /// Find Online: the server searches the web for the game's official rulebooks, books in `language` (ISO 639-1,
    /// the players' language, #102) first; rows stream in as they're found.
    public func search(_ query: String, language: String? = nil) -> AsyncThrowingStream<FindEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    var req = request("v1/rulebooks/search", method: "POST")
                    req.setValue("application/json", forHTTPHeaderField: "content-type")
                    var body = ["query": query]
                    if let language { body["language"] = language }
                    req.httpBody = try JSONSerialization.data(withJSONObject: body)
                    req.timeoutInterval = max(timeout, 180)
                    let (bytes, response) = try await authorized(req) { try await session.bytes(for: $0) }
                    let http = response as? HTTPURLResponse
                    guard http?.statusCode == 200 else {
                        var body = ""
                        for try await line in bytes.lines { body += line }
                        throw ClaudeAPIError(status: http?.statusCode ?? 0, body: body,
                                             retryAfter: http?.value(forHTTPHeaderField: "retry-after").flatMap(TimeInterval.init))
                    }
                    var parser = FindLineParser()
                    for try await line in bytes.lines {
                        if let event = try parser.parse(line) { continuation.yield(event) }
                    }
                    if !parser.finished { throw FindError("The search stopped early. Try again.", code: "search_stopped") }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    /// One ticked row: the server downloads it, checks it's the game's PDF and keeps it; `progress` gets 0…1 as the
    /// bytes arrive. Throws `FindError` with a short message for the row.
    public func fetch(_ row: FoundRulebook, game: String?, progress: @Sendable (Double) -> Void = { _ in }) async throws -> FetchedRulebook {
        var req = request("v1/rulebooks/fetch", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        var body: [String: String] = ["url": row.url.absoluteString, "title": row.title]
        if let game { body["game"] = game }
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        req.timeoutInterval = max(timeout, 120)
        let (bytes, response) = try await authorized(req) { try await session.bytes(for: $0) }
        let http = response as? HTTPURLResponse
        let status = http?.statusCode ?? 0
        var data = Data()
        let expected = Double(http?.expectedContentLength ?? -1)
        var last = 0.0
        for try await byte in bytes {
            data.append(byte)
            if status == 200, expected > 0, data.count % 65_536 == 0 {
                let f = Double(data.count) / expected
                if f - last >= 0.02 { last = f; progress(min(f, 1)) }
            }
        }
        guard status == 200 else {
            let error = ClaudeAPIError(status: status, body: String(decoding: data, as: UTF8.self))
            if status == 401 || status == 429 || status >= 500 && error.errorType == "api_error" { throw error }
            let body = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? [String: Any]
            throw FindError(error.message ?? "Couldn't download it", code: body?["code"] as? String ?? "failed",
                            params: FindLineParser.params(body?["params"]), openInBrowser: error.errorType == "site_blocked")
        }
        progress(1)
        let id = http?.value(forHTTPHeaderField: "x-rulebook-id") ?? Self.id(of: data)
        return FetchedRulebook(id: id, pages: Int(http?.value(forHTTPHeaderField: "x-rulebook-pages") ?? "") ?? 0, data: data)
    }
}

// MARK: Import (S15 processing)

/// Where an import is, per file (`POST /v1/rulebooks/import`): one event per step the server reports.
public enum ImportEvent: Equatable, Sendable {
    /// Bytes so far of `total` (0 when the site doesn't say).
    case downloading(bytes: Int, total: Int)
    case downloaded(bytes: Int)
    /// A big file made smaller (mutool, #101).
    case shrunk(from: Int, to: Int)
    /// Small enough as it is.
    case shrinkSkipped
    /// Reading its first pages (the text layer, OCR when needed).
    case reading
    /// The game and role (the search's), confirmed, with the first pages' text.
    case sorted(SortedBook)
    /// Stored on the server; the bytes are at `GET /v1/rulebooks/<id>/pdf`.
    case ready(id: String, pages: Int, bytes: Int)
}

/// What the server says about a processed book.
public struct SortedBook: Equatable, Sendable {
    public var game: String?
    public var role: BookRole
    public var title: String?
    /// The first pages' text (≤1,500 characters): the cover text shown before adding.
    public var firstPages: String
    /// The file's language as the server detected it (#102); nil: unknown (or an older server).
    public var language: String?

    public init(game: String? = nil, role: BookRole, title: String? = nil, firstPages: String = "", language: String? = nil) {
        self.game = game
        self.role = role
        self.title = title
        self.firstPages = firstPages
        self.language = language
    }
}

/// An import that stopped: at which step, and why (short, for the row).
public struct ImportFailure: Error, Equatable, Sendable, CustomStringConvertible {
    public enum Step: String, CaseIterable, Sendable { case download, shrink, read, sort }
    public var step: Step
    /// Short, in English (the server's), or the app's own localized text once it has mapped `code`.
    public var message: String
    /// The server's stable code (`not_pdf`, `wrong_game`, `too_big`…), shown in the app's language (#102).
    public var code: String?
    /// What the code's text needs (`game`, `maxMB`, `status`).
    public var params: [String: String]
    /// The site refuses downloads that aren't a person's: the link still opens in the browser.
    public var openInBrowser: Bool

    public init(step: Step, message: String, code: String? = nil, params: [String: String] = [:], openInBrowser: Bool = false) {
        self.step = step
        self.message = message
        self.code = code
        self.params = params
        self.openInBrowser = openInBrowser
    }

    public var description: String { message }
}

/// The import's NDJSON lines → `ImportEvent`s; a `failed` line throws `ImportFailure`. Unknown or broken lines are
/// skipped.
public struct ImportLineParser: Sendable {
    public private(set) var isReady = false

    public init() {}

    public mutating func parse(_ line: String) throws -> ImportEvent? {
        let trimmed = line.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty, let o = try? JSONSerialization.jsonObject(with: Data(trimmed.utf8)) as? [String: Any],
              let step = o["step"] as? String else { return nil }
        let int = { (k: String) in (o[k] as? NSNumber)?.intValue ?? 0 }
        switch step {
        case "download": return .downloading(bytes: int("bytes"), total: int("total"))
        case "downloaded": return .downloaded(bytes: int("bytes"))
        case "shrink": return o["skipped"] as? Bool == true ? .shrinkSkipped : .shrunk(from: int("from"), to: int("to"))
        case "read": return .reading
        case "sorted":
            return .sorted(SortedBook(game: o["game"] as? String, role: o["role"] as? String == "add_on" ? .addOn : .core,
                                      title: o["title"] as? String, firstPages: o["firstPages"] as? String ?? "",
                                      language: o["language"] as? String))
        case "ready":
            guard let id = o["id"] as? String else { return nil }
            isReady = true
            return .ready(id: id, pages: int("pages"), bytes: int("bytes"))
        case "failed":
            throw ImportFailure(step: ImportFailure.Step(rawValue: o["at"] as? String ?? "") ?? .download,
                                message: o["message"] as? String ?? "Couldn't process it. Try again.",
                                code: o["code"] as? String ?? "failed", params: FindLineParser.params(o["params"]),
                                openInBrowser: o["openInBrowser"] as? Bool ?? false)
        default: return nil
        }
    }
}

extension RulebookServer {
    /// One ticked row through the server's steps (download, shrink, read, sort), as they happen. Ends after `ready`;
    /// throws `ImportFailure` with the step it stopped at. Cancelling stops it, and the server forgets the book.
    public func importBook(_ row: FoundRulebook, game: String?) -> AsyncThrowingStream<ImportEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    var req = request("v1/rulebooks/import", method: "POST")
                    req.setValue("application/json", forHTTPHeaderField: "content-type")
                    var body: [String: String] = ["url": row.url.absoluteString, "title": row.title, "role": row.role == .addOn ? "add_on" : "core"]
                    if let game { body["game"] = game }
                    req.httpBody = try JSONSerialization.data(withJSONObject: body)
                    req.timeoutInterval = max(timeout, 240)
                    let (bytes, response) = try await authorized(req) { try await session.bytes(for: $0) }
                    let http = response as? HTTPURLResponse
                    guard http?.statusCode == 200 else {
                        var text = ""
                        for try await line in bytes.lines { text += line }
                        throw ClaudeAPIError(status: http?.statusCode ?? 0, body: text,
                                             retryAfter: http?.value(forHTTPHeaderField: "retry-after").flatMap(TimeInterval.init))
                    }
                    var parser = ImportLineParser()
                    for try await line in bytes.lines {
                        if let e = try parser.parse(line) { continuation.yield(e) }
                    }
                    if !parser.isReady { throw ImportFailure(step: .download, message: "It stopped early. Try again.", code: "stopped_early") }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }
}
