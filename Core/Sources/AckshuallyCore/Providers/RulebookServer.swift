import Foundation
import CryptoKit

/// How far the server is with reading a book's scanned pages (spec S2, #56). The server OCRs a book once, when it
/// is uploaded, for pages without a real text layer, and writes the words into a copy of the PDF as an invisible
/// text layer; answers then read and highlight those pages like any other.
public struct ServerOCRStatus: Codable, Equatable, Sendable {
    /// Whether the book can be asked about: the server answers only once it has read all of it (its index, and the
    /// words of its scanned pages).
    public struct Reading: Codable, Equatable, Sendable {
        public enum State: String, Codable, Sendable { case reading, ready, failed }

        public var state: State
        public var pages: Int
        /// About how long is left.
        public var seconds: Int

        public init(state: State, pages: Int = 0, seconds: Int = 0) {
            self.state = state
            self.pages = pages
            self.seconds = seconds
        }
    }

    public enum State: String, Codable, Sendable {
        /// The server hasn't checked the pages yet.
        case checking
        /// Pages need reading; another book is being read first.
        case queued
        case reading
        /// Read: `pages` pages got a text layer (the copy is at `/v1/rulebooks/<id>/pdf`).
        case done
        /// Every page has real text: nothing to read.
        case none
        case failed
        /// OCR is off on the server.
        case off
        /// A state this app doesn't know (a newer server).
        case unknown

        public init(from decoder: Decoder) throws {
            self = State(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .unknown
        }
    }

    public var state: State
    /// Pages that need reading.
    public var pages: Int
    /// Of those, pages read so far.
    public var done: Int
    /// The words read on the book's first 2 pages, once those that need reading are read ("" when none does); nil
    /// before, or from an older server. The sorter (S14) waits for it to name a scan at import.
    public var firstPages: String?
    /// The book's language as the server detected it from its text (#102): ISO 639-1, "multi", or nil while unknown
    /// (no text yet) or from an older server. Not part of the server's `ocr` object: `status` fills it in.
    public var language: String?
    /// nil from an older server, which answers at any time. Like `language`, filled in by `status`.
    public var reading: Reading?

    public init(state: State, pages: Int = 0, done: Int = 0, firstPages: String? = nil, language: String? = nil,
                reading: Reading? = nil) {
        self.state = state
        self.pages = pages
        self.done = done
        self.firstPages = firstPages
        self.language = language
        self.reading = reading
    }

    /// Still working: checking, queued or reading.
    public var isWorking: Bool { state == .checking || state == .queued || state == .reading }

    /// The copy with the text layer is worth fetching.
    public var hasCopy: Bool { state == .done && pages > 0 }
}

/// The rulebook routes of the ackshually server (`Server/src/engine.ts`): books are known by the sha256 of their
/// bytes. Used by `ServerEngineProvider` (upload what's missing) and by the app (OCR progress, the OCR'd copy,
/// forgetting a removed book).
public struct RulebookServer: Sendable {
    public var baseURL: URL
    /// The session token for every request; on a 401 it's invalidated and the request sent once more.
    public var auth: any SessionTokenSource
    public var timeout: TimeInterval
    let session: URLSession

    public init(baseURL: URL, auth: any SessionTokenSource, timeout: TimeInterval = 120, session: URLSession = .shared) {
        self.baseURL = baseURL
        self.auth = auth
        self.timeout = timeout
        self.session = session
    }

    /// A fixed token (tests).
    public init(baseURL: URL, token: String, timeout: TimeInterval = 120, session: URLSession = .shared) {
        self.init(baseURL: baseURL, auth: StaticToken(token), timeout: timeout, session: session)
    }

    /// A book's id on the server.
    public static func id(of pdf: Data) -> String {
        SHA256.hash(data: pdf).map { String(format: "%02x", $0) }.joined()
    }

    func request(_ path: String, method: String) -> URLRequest {
        var req = URLRequest(url: baseURL.appendingPathComponent(path))
        req.httpMethod = method
        req.timeoutInterval = timeout
        return req
    }

    /// Sends `req` with the session token; a 401 invalidates it, and the request goes once more with a new one.
    func authorized<T>(_ req: URLRequest, _ send: (URLRequest) async throws -> (T, URLResponse)) async throws -> (T, URLResponse) {
        var req = req
        let token = try await auth.token()
        req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization")
        let first = try await send(req)
        guard (first.1 as? HTTPURLResponse)?.statusCode == 401 else { return first }
        await auth.invalidate(token)
        let fresh = try await auth.token()
        guard fresh != token else { return first }
        req.setValue("Bearer \(fresh)", forHTTPHeaderField: "authorization")
        return try await send(req)
    }

    /// A line said out loud (`Server/src/speech.ts`), as WAV.
    public func speech(_ text: String, language: String) async throws -> Data {
        var req = request("v1/speech", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONEncoder().encode(["text": text, "language": language])
        let (data, resp) = try await authorized(req) { try await session.data(for: $0) }
        try Self.check(data, resp)
        return data
    }

    /// The photo of an earlier question of the account's (`Server/src/photos.ts`).
    public func photo(id: String) async throws -> Data {
        let (data, resp) = try await data("v1/photos/\(id)", method: "GET")
        try Self.check(data, resp)
        return data
    }

    private func data(_ path: String, method: String) async throws -> (Data, URLResponse) {
        try await authorized(request(path, method: method)) { try await session.data(for: $0) }
    }

    static func check(_ data: Data, _ response: URLResponse, ok: Set<Int> = [200]) throws {
        let http = response as? HTTPURLResponse
        let status = http?.statusCode ?? 0
        guard ok.contains(status) else {
            throw ClaudeAPIError(status: status, body: String(decoding: data, as: UTF8.self),
                                 retryAfter: http?.value(forHTTPHeaderField: "retry-after").flatMap(TimeInterval.init))
        }
    }

    /// `id`: the book's own, when `pdf` may be the server's OCR'd copy of it (the bytes' hash then isn't its id). A server
    /// that doesn't know that copy answers 409.
    ///
    /// Sends the book unless the server has it (checked by id first, so an unchanged book is never resent).
    /// Callers sending the same book at once (a viewer's OCR progress and its first answer) share one upload.
    /// Returns the book's language as the server knows it (#102; nil for a scan not read yet).
    @discardableResult
    public func upload(_ pdf: Data, id: String? = nil) async throws -> String? {
        let id = id ?? Self.id(of: pdf)
        return try await Self.uploads.once("\(baseURL.absoluteString) \(id)") { try await send(pdf, id: id) }
    }

    /// Uploads in flight in this process, by server and book.
    private static let uploads = InFlight()

    private actor InFlight {
        private var tasks: [String: Task<String?, Error>] = [:]

        func once(_ key: String, _ work: @escaping @Sendable () async throws -> String?) async throws -> String? {
            if let running = tasks[key] { return try await running.value }
            let task = Task { try await work() }
            tasks[key] = task
            defer { tasks[key] = nil }
            return try await task.value
        }
    }

    private func send(_ pdf: Data, id: String) async throws -> String? {
        let (_, head) = try await data("v1/rulebooks/\(id)", method: "HEAD")
        if let head = head as? HTTPURLResponse, head.statusCode == 200 {
            return head.value(forHTTPHeaderField: "x-rulebook-language")
        }
        var put = request(id == Self.id(of: pdf) ? "v1/rulebooks" : "v1/rulebooks/\(id)", method: "PUT")
        put.setValue("application/pdf", forHTTPHeaderField: "content-type")
        let (reply, resp) = try await authorized(put) { try await session.upload(for: $0, from: pdf) }
        try Self.check(reply, resp)
        return (try? JSONSerialization.jsonObject(with: reply) as? [String: Any])?["language"] as? String
    }

    /// The book's OCR progress and language; nil when the server doesn't have it (never uploaded, or forgotten since).
    /// Asking also tells the server this is the book on screen: it is read first.
    public func status(id: String) async throws -> ServerOCRStatus? {
        let (data, resp) = try await data("v1/rulebooks/\(id)", method: "GET")
        if (resp as? HTTPURLResponse)?.statusCode == 404 { return nil }
        try Self.check(data, resp)
        struct Reply: Decodable { var present: Bool; var ocr: ServerOCRStatus?; var language: String?; var reading: ServerOCRStatus.Reading? }
        let r = try JSONDecoder().decode(Reply.self, from: data)
        guard r.present else { return nil }
        // An older server (no OCR) says nothing: nothing to read.
        var status = r.ocr ?? ServerOCRStatus(state: .off)
        status.language = r.language
        status.reading = r.reading
        return status
    }

    /// A book the server couldn't read: once more.
    public func readAgain(id: String) async throws {
        let (data, resp) = try await data("v1/rulebooks/\(id)/read", method: "POST")
        try Self.check(data, resp, ok: [200, 202, 204])
    }

    /// The book as the server's engine reads it: once OCR is done, the copy with the invisible text layer.
    public func copy(id: String) async throws -> Data {
        let (data, resp) = try await data("v1/rulebooks/\(id)/pdf", method: "GET")
        try Self.check(data, resp)
        return data
    }

    /// A small picture (JPEG) of the first page.
    public func cover(id: String) async throws -> Data {
        let (data, resp) = try await data("v1/rulebooks/\(id)/pages/0", method: "GET")
        try Self.check(data, resp)
        return data
    }

    /// The set's glossary terms (the rulebook's terms, then what players say), to prime dictation. Empty until the
    /// server has built the glossary (during the set's first answers), and from a server without the route.
    public func glossary(for r: AnswerRequest) async throws -> [String] {
        var req = request("v1/rulebooks/glossary", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = try JSONSerialization.data(withJSONObject: ServerEngineProvider.setFields(for: r), options: [.sortedKeys])
        let (data, resp) = try await authorized(req) { try await session.data(for: $0) }
        if (resp as? HTTPURLResponse)?.statusCode == 404 { return [] }
        try Self.check(data, resp)
        struct Reply: Decodable { var terms: [String] }
        return try JSONDecoder().decode(Reply.self, from: data).terms
    }

    /// The user removed the book: the server stops reading it and forgets it.
    public func forget(id: String) async throws {
        let (data, resp) = try await data("v1/rulebooks/\(id)", method: "DELETE")
        try Self.check(data, resp, ok: [200, 204, 404])
    }
}
