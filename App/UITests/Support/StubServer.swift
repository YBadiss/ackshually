import Foundation
import Network
import UIKit
import CryptoKit

/// A local stand-in for the ackshually server's answer engine, so UI tests never reach the real one. It listens
/// on 127.0.0.1 (the simulator shares the Mac's network), records each request's headers and answers
/// `POST /v1/auth/dev {token}` with the session `acks_<token>` (the simulator can't attest, so the app exchanges
/// its developer token), then `POST /v1/answer` according to the token the session came from:
///   fake-ok → the engine's NDJSON stream of `answerJSON`, each quote placed on its page, once a rulebook was
///   uploaded (before that: 404 `not_found_error`, so the app checks with HEAD and uploads it, as with the real
///   server) · fake-revoked → 401 · fake-busy → 429 with retry-after 30 · fake-daily → 429 without retry-after
///   (the daily cap). Error bodies use Anthropic's shape, like the server. Find Online (S15) with fake-ok:
///   `/v1/rulebooks/search` streams two made-up books (Woodland Court and its Rivers add-on), `/v1/rulebooks/import`
///   streams each one's steps, and `/v1/rulebooks/<id>/pdf` serves a small generated PDF.
final class StubServer: @unchecked Sendable {
    struct Request { var method: String; var path: String; var headers: [String: String]; var body = "" }

    private let listener: NWListener
    private let queue = DispatchQueue(label: "stub-server")
    private let lock = NSLock()
    private var requests: [Request] = []
    private var uploaded = false
    private let answerJSON: String

    var seen: [Request] { lock.withLock { requests } }
    var url: String { "http://127.0.0.1:\(listener.port?.rawValue ?? 0)" }

    init(answerJSON: String) throws {
        self.answerJSON = answerJSON
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        listener = try NWListener(using: params)
        let ready = DispatchSemaphore(value: 0)
        listener.stateUpdateHandler = { if case .ready = $0 { ready.signal() } }
        listener.newConnectionHandler = { [weak self] c in self?.accept(c) }
        listener.start(queue: queue)
        _ = ready.wait(timeout: .now() + 5)
    }

    func stop() { listener.cancel() }

    private func accept(_ c: NWConnection) {
        c.start(queue: queue)
        read(c, buffer: Data())
    }

    /// Reads the head, then the body up to content-length, then answers.
    private func read(_ c: NWConnection, buffer: Data) {
        c.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [weak self] data, _, done, error in
            guard let self else { return }
            var buf = buffer
            if let data { buf.append(data) }
            if let head = buf.range(of: Data("\r\n\r\n".utf8)) {
                let req = Self.parse(String(decoding: buf[..<head.lowerBound], as: UTF8.self))
                let length = Int(req.headers["content-length"] ?? "0") ?? 0
                if buf.count - head.upperBound >= length {
                    var req = req
                    req.body = String(decoding: buf[head.upperBound...], as: UTF8.self)
                    self.lock.withLock { self.requests.append(req) }
                    return self.respond(c, to: req)
                }
            }
            if done || error != nil { return c.cancel() }
            self.read(c, buffer: buf)
        }
    }

    private static func parse(_ head: String) -> Request {
        let lines = head.components(separatedBy: "\r\n")
        let start = lines.first?.split(separator: " ").map(String.init) ?? []
        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            guard let i = line.firstIndex(of: ":") else { continue }
            headers[line[..<i].lowercased()] = line[line.index(after: i)...].trimmingCharacters(in: .whitespaces)
        }
        return Request(method: start.first ?? "", path: start.dropFirst().first ?? "", headers: headers)
    }

    private func respond(_ c: NWConnection, to req: Request) {
        // A session token is acks_<the fake token it was exchanged for>.
        let token = req.headers["authorization"]?.replacingOccurrences(of: "Bearer acks_", with: "")
        let response: String
        if req.method == "POST", req.path == "/v1/auth/dev" {
            let sent = (try? JSONSerialization.jsonObject(with: Data(req.body.utf8)) as? [String: String])?["token"] ?? ""
            let body = #"{"token":"acks_\#(sent)","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"dev:stub"}"#
            response = head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body
            return c.send(content: Data(response.utf8), completion: .contentProcessed { _ in c.cancel() })
        }
        if token == "fake-ok" || req.path.hasPrefix("/files/"), let data = findOnline(req) {
            return c.send(content: data, completion: .contentProcessed { _ in c.cancel() })
        }
        let uploaded = lock.withLock { self.uploaded }
        switch (req.method, req.path, token) {
        case ("HEAD", let p, "fake-ok") where p.hasPrefix("/v1/rulebooks/"):
            response = head(uploaded ? 200 : 404, ["content-length": "0"])
        case ("PUT", "/v1/rulebooks", "fake-ok"):
            lock.withLock { self.uploaded = true }
            let body = #"{"id":"stub","pages":1}"#
            response = head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body
        case ("POST", "/v1/answer", "fake-ok") where !uploaded:
            response = error(404, "not_found_error", "Unknown rulebook: upload it first")
        case ("POST", "/v1/answer", "fake-ok"):
            response = head(200, ["content-type": "application/x-ndjson"]) + ndjson()
        case ("POST", "/v1/answer", "fake-busy"):
            response = error(429, "rate_limit_error", "Too many requests, try again shortly", ["retry-after": "30"])
        case ("POST", "/v1/answer", "fake-daily"):
            response = error(429, "rate_limit_error", "Today's usage limit is reached, try again tomorrow")
        case ("POST", "/v1/answer", _):
            response = error(401, "authentication_error", "Missing or unknown app token")
        default:
            response = error(404, "not_found_error", "Not found")
        }
        c.send(content: Data(response.utf8), completion: .contentProcessed { _ in c.cancel() })
    }

    // MARK: Find Online (S15)

    private static let found: [(game: String, title: String, role: String, file: String)] = [
        ("Woodland Court", "Law of Woodland Court", "core", "woodland-law.pdf"),
        ("Woodland Court", "Rivers Expansion Rules", "add_on", "woodland-rivers.pdf"),
    ]

    /// The search, an import and the processed book's bytes; nil for any other request.
    private func findOnline(_ req: Request) -> Data? {
        func line(_ obj: [String: Any]) -> String { String(decoding: try! JSONSerialization.data(withJSONObject: obj), as: UTF8.self) + "\n" }
        switch (req.method, req.path) {
        case ("POST", "/v1/rulebooks/search"):
            var out = line(["type": "progress", "stage": "search", "detail": "woodland court rules"])
            for b in Self.found {
                out += line(["type": "row", "row": ["game": b.game, "title": b.title, "role": b.role, "url": "\(url)/files/\(b.file)",
                                                     "sourceDomain": "woodlandgames.example", "language": "en", "isOfficial": true,
                                                     "isCurrent": true, "downloadable": true]])
            }
            out += line(["type": "done", "rows": Self.found.count])
            return Data((head(200, ["content-type": "application/x-ndjson"]) + out).utf8)
        case ("POST", "/v1/rulebooks/import"):
            let body = (try? JSONSerialization.jsonObject(with: Data(req.body.utf8)) as? [String: String]) ?? [:]
            guard let b = Self.found.first(where: { body["url"]?.hasSuffix($0.file) == true }) else { return nil }
            let pdf = Self.pdf(b.title)
            var out = line(["step": "download", "bytes": pdf.count / 2, "total": pdf.count])
            out += line(["step": "downloaded", "bytes": pdf.count])
            out += line(["step": "shrink", "skipped": true])
            out += line(["step": "read", "done": false])
            out += line(["step": "sorted", "game": b.game, "role": b.role, "title": b.title, "firstPages": "\(b.title) · page one"])
            out += line(["step": "ready", "id": b.file, "pages": 1, "bytes": pdf.count])
            return Data((head(200, ["content-type": "application/x-ndjson"]) + out).utf8)
        case ("GET", let p) where p.hasPrefix("/files/"):
            // The publisher's file itself, as the in-app browser opens it.
            guard let b = Self.found.first(where: { p.hasSuffix($0.file) }) else { return nil }
            let pdf = Self.pdf(b.title)
            return Data(head(200, ["content-type": "application/pdf", "content-length": "\(pdf.count)"]).utf8) + pdf
        case ("HEAD", let p) where p.hasPrefix("/v1/rulebooks/"):
            // The server keeps what it processed: asking later needs no upload.
            guard Self.found.contains(where: { p.hasSuffix(Self.sha(Self.pdf($0.title))) }) else { return nil }
            return Data(head(200, ["content-length": "0"]).utf8)
        case ("GET", let p) where p.hasPrefix("/v1/rulebooks/") && !p.hasSuffix("/pdf"):
            guard let b = Self.found.first(where: { p.hasSuffix(Self.sha(Self.pdf($0.title))) }) else { return nil }
            let body = #"{"id":"\#(Self.sha(Self.pdf(b.title)))","present":true,"ocr":{"state":"none","pages":0,"done":0}}"#
            return Data((head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body).utf8)
        case ("GET", let p) where p.hasPrefix("/v1/rulebooks/") && p.hasSuffix("/pdf"):
            guard let b = Self.found.first(where: { p.contains($0.file) }) else { return nil }
            let pdf = Self.pdf(b.title)
            return Data(head(200, ["content-type": "application/pdf", "content-length": "\(pdf.count)"]).utf8) + pdf
        default:
            return nil
        }
    }

    /// A one-page PDF with the book's title on it, made once (its bytes, so its id, stay the same).
    nonisolated(unsafe) private static var pdfs: [String: Data] = [:]
    private static let pdfLock = NSLock()
    private static func pdf(_ title: String) -> Data {
        pdfLock.withLock {
            if let d = pdfs[title] { return d }
            let d = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 612, height: 792)).pdfData { ctx in
                ctx.beginPage()
                (title as NSString).draw(at: CGPoint(x: 72, y: 72), withAttributes: [.font: UIFont.systemFont(ofSize: 24)])
            }
            pdfs[title] = d
            return d
        }
    }

    private static func sha(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }

    private func head(_ status: Int, _ headers: [String: String]) -> String {
        let reason = [200: "OK", 401: "Unauthorized", 404: "Not Found", 429: "Too Many Requests"][status] ?? "Error"
        let lines = headers.merging(["connection": "close"]) { a, _ in a }.map { "\($0): \($1)" }
        return "HTTP/1.1 \(status) \(reason)\r\n" + lines.joined(separator: "\r\n") + "\r\n\r\n"
    }

    private func error(_ status: Int, _ type: String, _ message: String, _ extra: [String: String] = [:]) -> String {
        let body = #"{"type":"error","error":{"type":"\#(type)","message":"\#(message)"}}"#
        return head(status, extra.merging(["content-type": "application/json", "content-length": "\(body.utf8.count)"]) { a, _ in a }) + body
    }

    /// The engine's events for `answerJSON`, one JSON object per line; each quote placed as one line of text.
    private func ndjson() -> String {
        func line(_ obj: [String: Any]) -> String {
            String(decoding: try! JSONSerialization.data(withJSONObject: obj), as: UTF8.self) + "\n"
        }
        let a = (try? JSONSerialization.jsonObject(with: Data(answerJSON.utf8)) as? [String: Any]) ?? [:]
        var out = line(["type": "first_token"])
        out += line(["type": "restated_question", "text": a["restated_question"] ?? ""])
        out += line(["type": "verdict", "text": a["verdict"] ?? ""])
        out += line(["type": "confidence", "confidence": a["confidence"] ?? "stated"])
        for (i, step) in ((a["steps"] as? [[String: Any]]) ?? []).enumerated() {
            for (j, e) in ((step["evidence"] as? [[String: Any]]) ?? []).enumerated() {
                out += line(["type": "evidence", "step": i, "index": j, "evidence": e])
                let match: [String: Any] = ["page": e["page"] ?? 1, "errorRate": 0, "matchedText": e["quote"] ?? "", "geometryScore": 1,
                                            "rects": [["x": 0.12, "y": 0.09, "w": 0.4, "h": 0.02]], "layout": "continuous",
                                            "coverage": 1, "fragments": [] as [Any], "layoutScore": NSNull()]
                out += line(["type": "highlight", "target": ["kind": "step", "step": i, "index": j], "evidence": e,
                             "outcome": ["kind": "matched", "match": match]])
            }
            out += line(["type": "step", "index": i, "step": step])
        }
        out += line(["type": "completed", "result": [
            "answer": a, "rawText": answerJSON, "model": "claude-sonnet-5-5", "stopReason": "end_turn", "parseError": NSNull(),
            "usage": ["inputTokens": 10, "outputTokens": 50, "cacheCreationInputTokens": 0, "cacheReadInputTokens": 0,
                      "cacheCreation1hInputTokens": 0],
        ]])
        return out
    }
}
