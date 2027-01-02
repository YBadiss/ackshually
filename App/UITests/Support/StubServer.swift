import CryptoKit
import Foundation
import Network
import UIKit

/// A local stand-in for the ackshually server's answer engine, so UI tests never reach the real one. It listens
/// on 127.0.0.1 (the simulator shares the Mac's network), records each request's headers and answers
/// `POST /v1/auth/dev {token}` with the session `acks_<token>` (the app exchanges the Debug build's
/// developer token), signs `sam@example.com` in with any code (`/v1/auth/email…`), keeps
/// an empty library for them (`/v1/library/changes`), then `POST /v1/answer` according to the token the session came from:
///   fake-ok → the engine's NDJSON stream of `answerJSON`, each quote placed on its page, once a rulebook was
///   uploaded (before that: 404 `not_found_error`, so the app uploads it, as with the real server), and already read · fake-revoked → 401 · fake-busy → 429 with retry-after 30 · fake-daily → 429 without retry-after
///   (the daily cap). Error bodies use Anthropic's shape, like the server. For Add a Game,
///   it finds one small generated PDF for any name (`/v1/rulebooks/find`, `/v1/rulebooks/found/…`).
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
        if req.method == "POST", req.path.hasPrefix("/v1/auth/") {
            let body = #"{"request":"r","token":"acks_account","expiresAt":"2030-01-01T00:00:00Z","expiresIn":3600,"subject":"user:u1","#
                + #""refreshToken":"ackr_1","account":{"id":"u1","email":"sam@example.com","name":null}}"#
            response = head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body
            return c.send(content: Data(response.utf8), completion: .contentProcessed { _ in c.cancel() })
        }
        if req.path.hasPrefix("/v1/library/changes") {
            // An account without games, that takes whatever it's sent.
            let body = #"{"games":[],"sessions":[],"turns":[],"revision":0,"more":false,"rejected":[]}"#
            response = head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body
            return c.send(content: Data(response.utf8), completion: .contentProcessed { _ in c.cancel() })
        }
        if let data = found(req) {
            return c.send(content: data, completion: .contentProcessed { _ in c.cancel() })
        }
        let uploaded = lock.withLock { self.uploaded }
        switch (req.method, req.path, token) {
        case ("HEAD", let p, "fake-ok") where p.hasPrefix("/v1/rulebooks/"):
            response = head(uploaded ? 200 : 404, ["content-length": "0"])
        case ("GET", let p, "fake-ok") where p.hasPrefix("/v1/rulebooks/") && uploaded:
            let body = #"{"present":true,"language":"en","ocr":{"state":"none","pages":0,"done":0},"reading":{"state":"ready","pages":1,"seconds":0}}"#
            response = head(200, ["content-type": "application/json", "content-length": "\(body.utf8.count)"]) + body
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

    // MARK: A rulebook found (Add a Game)

    /// The search, its one result's first page and PDF, and adding it; nil for any other request.
    private func found(_ req: Request) -> Data? {
        let pdf = Self.pdf("Woodland Court"), id = Self.sha256(pdf)
        func reply(_ type: String, _ body: Data) -> Data { Data(head(200, ["content-type": type, "content-length": "\(body.count)"]).utf8) + body }
        switch (req.method, req.path) {
        case ("POST", "/v1/rulebooks/find"):
            let line = #"{"type":"found","id":"\#(id)","title":"Law of Woodland Court","site":"woodland.example","pages":1,"language":"en","rank":0}"#
            return reply("application/x-ndjson", Data((line + "\n" + #"{"type":"done"}"# + "\n").utf8))
        case ("GET", "/v1/rulebooks/found/\(id)/0"), ("GET", "/v1/rulebooks/found/\(id)/1"):
            let size = CGSize(width: 90, height: 120)
            return reply("image/jpeg", UIGraphicsImageRenderer(size: size).jpegData(withCompressionQuality: 0.8) { ctx in
                UIColor.brown.setFill()
                ctx.fill(CGRect(origin: .zero, size: size))
            })
        case ("GET", "/v1/rulebooks/found/\(id)/pdf"):
            return reply("application/pdf", pdf)
        case ("POST", "/v1/rulebooks/found/\(id)"):
            lock.withLock { uploaded = true }
            return reply("application/json", Data(#"{"id":"\#(id)","pages":1,"ocr":{"state":"none","pages":0,"done":0},"language":"en"}"#.utf8))
        default:
            return nil
        }
    }

    private static func sha256(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }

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
