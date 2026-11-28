import Foundation
import AckshuallyCore
import PDFKit

/// `bench engine-dump [--out DIR]`: what Core computes on the real rulebooks, as JSON, so another implementation
/// of the engine (Engine/, TypeScript on PDFium) can be compared with it input for input (`Engine/src/compare.ts`):
/// - `texts/<book>.json`: each page's text layer (PDFKit), headings, size;
/// - `quotes.json` + `swift-matches.jsonl`: every quote of the match set and of the kept runs in `results/`, and
///   the current matcher's outcome for each (kind, page, rects);
/// - `swift-retrieval.json`: pages page selection picks for each question of `questions/m1.json`, two settings;
/// - `request-body.json`: one full request body (history, several books), to check the bytes match;
/// - `timings.json`: time to parse each book and to match all quotes.
/// No API calls. PDFs that aren't present are skipped.
enum EngineDump {
    struct Book: Codable { var id: String; var pdf: String }
    struct PageDump: Codable { var page: Int; var text: String; var headings: String; var width: Double; var height: Double }
    struct QuoteInput: Codable, Hashable { var game: String; var page: Int; var quote: String; var source: String }
    struct MatchDump: Codable {
        var game: String, page: Int, quote: String
        var kind: String
        var matchedPage: Int?
        var errorRate: Double?
        var coverage: Double?
        var rects: [NormalizedBox]
        var reason: String?
    }
    struct RetrievalDump: Codable {
        var setting: String, id: String, game: String
        var pages: [Int], ranked: [Int], full: Bool, reason: String?, confidence: Double
    }

    /// Single-book games of the match set and m1 (the ids quotes are recorded under), plus the books used elsewhere.
    static let games: [Book] = [
        .init(id: "powergrid", pdf: "assets/rulebooks/powergrid.pdf"),
        .init(id: "root", pdf: "assets/rulebooks/root-learning.pdf"),
        .init(id: "azul", pdf: "assets/rulebooks/azul.pdf"),
        .init(id: "dune", pdf: "assets/rulebooks/dune-imperium.pdf"),
    ]
    static let extraBooks: [Book] = [
        .init(id: "fixture", pdf: "evals/fixtures/fake-rulebook.pdf"),
        .init(id: "root-law", pdf: "assets/rulebooks/root-law.pdf"),
        .init(id: "root-riverfolk-learning", pdf: "assets/rulebooks/root-riverfolk-learning.pdf"),
        .init(id: "root-underworld-learning", pdf: "assets/rulebooks/root-underworld-learning.pdf"),
        .init(id: "root-marauder-learning", pdf: "assets/rulebooks/root-marauder-learning.pdf"),
        .init(id: "root-homeland-learning", pdf: "assets/rulebooks/root-homeland-learning.pdf"),
        .init(id: "root-clockwork-law", pdf: "assets/rulebooks/root-clockwork-law.pdf"),
    ]

    static func run(root: URL, bench: URL, out: URL) throws {
        let fm = FileManager.default
        try fm.createDirectory(at: out.appendingPathComponent("texts"), withIntermediateDirectories: true)
        let enc = JSONEncoder()
        enc.outputFormatting = [.sortedKeys]
        var timings: [String: Double] = [:]

        // 1. Text layers.
        var indexes: [String: RulebookIndex] = [:]
        var books: [Book] = []
        for b in games + extraBooks {
            let url = root.appendingPathComponent(b.pdf)
            guard fm.fileExists(atPath: url.path) else { print("skip \(b.id): \(b.pdf) not present"); continue }
            let t0 = Date()
            guard let rb = RulebookIndex(url: url) else { print("skip \(b.id): unreadable"); continue }
            timings["parse.\(b.id)"] = Date().timeIntervalSince(t0)
            indexes[b.id] = rb
            books.append(b)
            let pages = (0..<rb.pageCount).map { i -> PageDump in
                let box = rb.document.page(at: i)?.bounds(for: .cropBox) ?? .zero
                return PageDump(page: i + 1, text: rb.pageTexts[i], headings: rb.headings[i], width: box.width, height: box.height)
            }
            try enc.encode(pages).write(to: out.appendingPathComponent("texts/\(b.id).json"))
        }
        try enc.encode(books).write(to: out.appendingPathComponent("books.json"))

        // 2. Quotes: the match set, then every quote recorded by a kept run on a single-book game.
        var quotes: [QuoteInput] = []
        var seen = Set<String>()
        func add(_ q: QuoteInput) {
            guard indexes[q.game] != nil, !q.quote.isEmpty, seen.insert("\(q.game)|\(q.page)|\(q.quote)").inserted else { return }
            quotes.append(q)
        }
        let set = try JSONDecoder().decode(MatchSet.self, from: Data(contentsOf: bench.appendingPathComponent("fixtures/match-set.json")))
        for e in set.quotes { add(.init(game: e.game, page: e.page, quote: e.quote, source: "match-set")) }
        let resultsDir = bench.appendingPathComponent("results")
        for dir in try fm.contentsOfDirectory(atPath: resultsDir.path).sorted() {
            let file = resultsDir.appendingPathComponent(dir).appendingPathComponent("results.jsonl")
            guard let text = try? String(contentsOf: file, encoding: .utf8) else { continue }
            for line in text.split(separator: "\n") {
                guard let obj = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any],
                      let game = obj["game"] as? String, let hs = obj["highlights"] as? [[String: Any]] else { continue }
                for h in hs {
                    guard let page = h["page"] as? Int, let q = h["quote"] as? String else { continue }
                    add(.init(game: game, page: page, quote: q, source: dir))
                }
            }
        }
        try enc.encode(quotes).write(to: out.appendingPathComponent("quotes.json"))

        // 3. Current matcher on every quote.
        var lines: [String] = []
        let t0 = Date()
        for q in quotes {
            let o = indexes[q.game]!.matcher.match(quote: q.quote, page: q.page)
            let m = o.match
            var reason: String?
            if case .notMatched(_, let r) = o { reason = r }
            let d = MatchDump(game: q.game, page: q.page, quote: q.quote, kind: MatchTools.kind(o), matchedPage: m?.page,
                              errorRate: m?.errorRate, coverage: m?.coverage, rects: m?.rects ?? [], reason: reason)
            lines.append(String(decoding: try enc.encode(d), as: UTF8.self))
        }
        timings["match.all"] = Date().timeIntervalSince(t0)
        try (lines.joined(separator: "\n") + "\n").write(to: out.appendingPathComponent("swift-matches.jsonl"), atomically: true, encoding: .utf8)

        // 4. Page selection (as `bench retrieve`: a follow-up pins the previous question's expected pages).
        let qfile = bench.appendingPathComponent("questions/m1.json")
        let qs = try JSONDecoder().decode(QuestionSet.self, from: Data(contentsOf: qfile))
        var retrieval: [RetrievalDump] = []
        let settings: [(String, PageSelectionOptions)] = [
            ("k4", PageSelectionOptions(topK: 4, neighbors: 0)),
            ("k3n1", PageSelectionOptions(topK: 3, neighbors: 1)),
        ]
        for g in qs.games {
            guard let rb = indexes[g.id] else { continue }
            for (name, po) in settings {
                var asked: [String: [Turn]] = [:]
                for q in g.questions {
                    let history = q.follows.flatMap { asked[$0] } ?? []
                    let prevPages = q.follows.flatMap { id in g.questions.first { $0.id == id }?.expectedPages } ?? []
                    let hist = history.map { t in Turn(question: t.question, answer: Answer(restatedQuestion: "", verdict: "", confidence: .stated,
                        steps: [Step(text: "", evidence: prevPages.map { Evidence(page: $0, quote: nil) })]), rawAssistantText: "") }
                    let sel = rb.select(question: q.question, history: hist, options: po)
                    asked[q.id] = history + [Turn(question: q.question, answer: nil, rawAssistantText: "")]
                    retrieval.append(.init(setting: name, id: q.id, game: g.id, pages: sel.pages, ranked: Array(sel.ranked.prefix(10)),
                                           full: sel.isFullDocument, reason: sel.reason, confidence: sel.confidence))
                }
            }
        }
        try enc.encode(retrieval).write(to: out.appendingPathComponent("swift-retrieval.json"))

        // 5. One request body: two books joined (contents note), a follow-up with history.
        if let fixture = try? Data(contentsOf: root.appendingPathComponent("evals/fixtures/fake-rulebook.pdf")) {
            let contents = RulebookContents(gameTitle: "Power Plant Rush", books: [("Rules", .core, 4), ("FAQ", .addOn, 4)],
                                            notInPlay: ["Big Expansion"])
            let r = AnswerRequest(pdf: fixture, documentTitle: "Power Plant Rush", question: "And if I have 3 plants?",
                                  history: [Turn(question: "How many plants can I own?", answer: nil, rawAssistantText: "{\"verdict\":\"3\"}")],
                                  contents: contents)
            let body = ClaudeProvider(config: ClaudeConfig(apiKey: "unused")).requestBody(for: r).serialized()
            try body.write(to: out.appendingPathComponent("request-body.json"), atomically: true, encoding: .utf8)
        }
        try enc.encode(timings).write(to: out.appendingPathComponent("timings.json"))
        print("wrote \(out.path): \(books.count) books, \(quotes.count) quotes, \(retrieval.count) selections")
    }
}
