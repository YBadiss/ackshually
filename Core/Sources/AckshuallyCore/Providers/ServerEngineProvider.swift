import Foundation

/// Answers through the answer engine on the ackshually server (`Server/`, `Engine/`): the server holds the API
/// key, joins the books, asks Claude and places each quote on its page, and streams the answer and its highlights
/// as NDJSON (one event per line). Rulebooks are sent once: the server keeps them by sha256 for a while, and when
/// it doesn't know one it answers 404 `not_found_error`; the provider then uploads what's missing and asks again.
///
/// Streams `AnswerEvent`s, with `.highlight` after each evidence item. Errors before the stream starts come in
/// Anthropic's shape, as `ClaudeAPIError`.
public final class ServerEngineProvider: AnswerProvider, @unchecked Sendable {
    public struct Config: Sendable {
        public var baseURL: URL
        /// The session token for every request; on a 401 it's invalidated and the request sent once more.
        public var auth: any SessionTokenSource
        public var model: String
        /// Idle timeout for the stream (and each upload).
        public var requestTimeout: TimeInterval

        public init(baseURL: URL, auth: any SessionTokenSource, model: String = "claude-sonnet-5-5", requestTimeout: TimeInterval = 120) {
            self.baseURL = baseURL
            self.auth = auth
            self.model = model
            self.requestTimeout = requestTimeout
        }

        /// A fixed token (tests).
        public init(baseURL: URL, token: String, model: String = "claude-sonnet-5-5", requestTimeout: TimeInterval = 120) {
            self.init(baseURL: baseURL, auth: StaticToken(token), model: model, requestTimeout: requestTimeout)
        }
    }

    public let config: Config
    private let session: URLSession

    public init(config: Config, session: URLSession = .shared) {
        self.config = config
        self.session = session
    }

    /// A book as the server knows it: its id, title and role.
    struct Book {
        var id: String
        var source: RulebookSource
    }

    static func books(for r: AnswerRequest) -> [Book] {
        let sources = r.sources ?? [RulebookSource(title: r.contents?.parts.first?.title ?? r.documentTitle, role: .core, pdf: r.pdf)]
        return sources.map { Book(id: $0.id ?? RulebookServer.id(of: $0.pdf), source: $0) }
    }

    // MARK: Request

    /// The books by id and the game: how the server knows the set (its joined document, index and glossary).
    static func setFields(for r: AnswerRequest, books: [Book]? = nil) -> [String: Any] {
        ["books": (books ?? Self.books(for: r)).map { ["id": $0.id, "title": $0.source.title, "role": $0.source.role.rawValue] },
         "gameTitle": r.contents?.gameTitle ?? r.documentTitle]
    }

    /// The `/v1/answer` body: the books by id, the game, the question and the conversation so far.
    public func requestBody(for r: AnswerRequest) -> Data { requestBody(for: r, books: Self.books(for: r)) }

    func requestBody(for r: AnswerRequest, books: [Book]) -> Data {
        var body: [String: Any] = Self.setFields(for: r, books: books).merging([
            "notInPlay": r.contents?.notInPlay ?? [],
            "question": r.question,
            "model": config.model,
            // This version shows `needs_more` and steps' points.
            "kinds": true,
            "history": r.history.map { t -> [String: Any] in
                var h: [String: Any] = ["question": t.question, "rawAssistantText": t.rawAssistantText]
                if let photos = t.photos { h["photos"] = photos }
                if let a = t.answer, let d = try? JSONEncoder().encode(a), let o = try? JSONSerialization.jsonObject(with: d) { h["answer"] = o }
                return h
            },
        ]) { a, _ in a }
        if let language = r.answerLanguage { body["language"] = language }
        if r.spoken {
            body["spoken"] = true
            body["aloud"] = r.aloud
        }
        if !r.photos.isEmpty { body["photos"] = r.photos.compactMap { $0.jpeg?.base64EncodedString() } }
        return (try? JSONSerialization.data(withJSONObject: body, options: [.sortedKeys])) ?? Data()
    }

    private func request(_ path: String, method: String) -> URLRequest {
        var req = URLRequest(url: config.baseURL.appendingPathComponent(path))
        req.httpMethod = method
        req.timeoutInterval = config.requestTimeout
        return req
    }

    /// Sends `req` with the session token; a 401 invalidates it, and the request goes once more with a new one.
    private func authorized<T>(_ req: URLRequest, _ send: (URLRequest) async throws -> (T, URLResponse)) async throws -> (T, URLResponse) {
        var req = req
        let token = try await config.auth.token()
        req.setValue("Bearer \(token)", forHTTPHeaderField: "authorization")
        let first = try await send(req)
        guard (first.1 as? HTTPURLResponse)?.statusCode == 401 else { return first }
        await config.auth.invalidate(token)
        let fresh = try await config.auth.token()
        guard fresh != token else { return first }
        req.setValue("Bearer \(fresh)", forHTTPHeaderField: "authorization")
        return try await send(req)
    }

    // MARK: Streaming

    public func answer(_ r: AnswerRequest) -> AsyncThrowingStream<AnswerEvent, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    try await self.stream(r) { continuation.yield($0) }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    func stream(_ r: AnswerRequest, emit: (AnswerEvent) -> Void) async throws {
        var req = request("v1/answer", method: "POST")
        req.setValue("application/json", forHTTPHeaderField: "content-type")
        req.httpBody = requestBody(for: r)
        var attempt = 0
        while true {
            let (bytes, response) = try await authorized(req) { try await session.bytes(for: $0) }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if status == 200 {
                var parser = NDJSONEventParser()
                for try await line in bytes.lines {
                    if Task.isCancelled { return }
                    for e in try parser.consume(line) { emit(e) }
                }
                if !parser.completed { throw ClaudeAPIError(status: 0, body: "stream error: the answer ended early") }
                return
            }
            var body = ""
            for try await line in bytes.lines { body += line }
            let retryAfter = (response as? HTTPURLResponse)?.value(forHTTPHeaderField: "retry-after").flatMap(TimeInterval.init)
            let error = ClaudeAPIError(status: status, body: body, retryAfter: retryAfter)
            // The server doesn't have (or no longer has) a book: send what's missing, then ask again, once.
            guard status == 404, error.errorType == "not_found_error", attempt == 0 else { throw error }
            attempt += 1
            req.httpBody = requestBody(for: r, books: try await upload(Self.books(for: r)))
        }
    }

    /// Sends the books the server doesn't have (it checks by id first, so an unchanged book is never resent). Returns them
    /// as the server knows them now: a copy whose original it has lost is a book of its own for this question.
    func upload(_ books: [Book]) async throws -> [Book] {
        let server = RulebookServer(baseURL: config.baseURL, auth: config.auth, timeout: config.requestTimeout, session: session)
        var known = books
        for (i, b) in books.enumerated() {
            do {
                try await server.upload(b.source.pdf, id: b.id)
            } catch let e as ClaudeAPIError where e.status == 409 {
                known[i].id = RulebookServer.id(of: b.source.pdf)
                try await server.upload(b.source.pdf)
            }
        }
        return known
    }
}

/// The server's NDJSON lines → `AnswerEvent`s. Separate from networking so it can be unit-tested.
public struct NDJSONEventParser: Sendable {
    public private(set) var completed = false

    public init() {}

    public mutating func consume(_ line: String) throws -> [AnswerEvent] {
        let trimmed = line.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty, let obj = try? JSONSerialization.jsonObject(with: Data(trimmed.utf8)) as? [String: Any],
              let type = obj["type"] as? String else { return [] }
        func decode<T: Decodable>(_ type: T.Type, _ key: String) -> T? {
            guard let v = obj[key], let d = try? JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed]) else { return nil }
            return try? JSONDecoder().decode(T.self, from: d)
        }
        switch type {
        case "first_token": return [.firstToken]
        case "restated_question": return (obj["text"] as? String).map { [.restatedQuestion($0)] } ?? []
        case "verdict": return (obj["text"] as? String).map { [.verdict($0)] } ?? []
        case "confidence": return decode(Confidence.self, "confidence").map { [.confidence($0)] } ?? []
        case "spoken_answer": return (obj["text"] as? String).map { [.spokenAnswer($0)] } ?? []
        case "branch": return decode(Branch.self, "branch").map { [.branch($0)] } ?? []
        case "evidence":
            guard let s = obj["step"] as? Int, let i = obj["index"] as? Int, let e = decode(Evidence.self, "evidence") else { return [] }
            return [.evidence(step: s, index: i, e.normalized())]
        case "step":
            guard let i = obj["index"] as? Int, var s = decode(Step.self, "step") else { return [] }
            s.evidence = s.evidence.map { $0.normalized() }
            return [.step(index: i, s)]
        case "highlight":
            guard let e = decode(Evidence.self, "evidence") else { return [] }
            return [.highlight(e.normalized(), (obj["outcome"] as? [String: Any]).flatMap(Self.outcome))]
        case "completed":
            guard let r = obj["result"] as? [String: Any] else { return [] }
            completed = true
            var answer: Answer?
            if let a = r["answer"], !(a is NSNull), let d = try? JSONSerialization.data(withJSONObject: a) {
                if var a = try? JSONDecoder().decode(Answer.self, from: d) {
                    a.steps = a.steps.map { $0.mapEvidence { $0.normalized() } }
                    answer = a
                }
            }
            var usage = TokenUsage()
            if let u = r["usage"], let d = try? JSONSerialization.data(withJSONObject: u) { usage = (try? JSONDecoder().decode(TokenUsage.self, from: d)) ?? usage }
            return [.completed(AnswerResult(answer: answer, rawText: r["rawText"] as? String ?? "", usage: usage,
                                            model: r["model"] as? String ?? "", stopReason: r["stopReason"] as? String,
                                            parseError: r["parseError"] as? String))]
        case "error":
            throw ClaudeAPIError(status: 0, body: "stream error: \(obj["message"] as? String ?? "unknown")")
        default:
            return []
        }
    }

    /// The engine's match outcome (`{kind, match | bestErrorRate + reason, claimedPage}`) → Core's.
    static func outcome(_ o: [String: Any]) -> MatchOutcome? {
        func match() -> QuoteMatch? {
            guard let m = o["match"], let d = try? JSONSerialization.data(withJSONObject: m) else { return nil }
            return try? JSONDecoder().decode(QuoteMatch.self, from: d)
        }
        switch o["kind"] as? String {
        case "matched": return match().map { .matched($0) }
        case "matched_other_page":
            guard let m = match(), let c = o["claimedPage"] as? Int else { return nil }
            return .matchedOtherPage(m, claimedPage: c)
        case "not_matched":
            return .notMatched(bestErrorRate: o["bestErrorRate"] as? Double, reason: o["reason"] as? String ?? "not found")
        default: return nil
        }
    }
}
