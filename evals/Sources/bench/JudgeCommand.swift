import Foundation
import AckshuallyCore
import PDFKit

/// `bench judge DIR [--questions FILE] [--judge-model ID]`: grades the records in DIR/results.jsonl that have an
/// answer and no judgement, with the same judge and page texts as `bench run`, then rewrites results.jsonl and
/// report.md. For runs made by another engine (`Engine/`, `npm run engine -- run`), so both are graded alike.
enum JudgeCommand {
    static func run(dir: URL, questions: URL, judgeModel: String, apiKey: String) async throws {
        let file = dir.appendingPathComponent("results.jsonl")
        var recs = Report.load(file)
        let set = try JSONDecoder().decode(QuestionSet.self, from: Data(contentsOf: questions))
        let judge = Judge(apiKey: apiKey, model: judgeModel)
        var docs: [String: (PDFDocument, RulebookContents, [String])] = [:]
        var graded = 0
        for i in recs.indices {
            guard recs[i].judge == nil, let a = recs[i].answer,
                  let g = set.games.first(where: { $0.id == recs[i].game }),
                  let q = g.questions.first(where: { $0.id == recs[i].id }) else { continue }
            let ticked = Set(q.addOns ?? [])
            let key = "\(g.id)|\(ticked.sorted().joined(separator: "+"))"
            if docs[key] == nil {
                let specs = g.bookSpecs
                let inPlay = specs.filter { $0.role == .core || ticked.contains($0.id) }
                let notInPlay = specs.filter { $0.role == .addOn && !ticked.contains($0.id) }.map(\.title)
                let sources = inPlay.compactMap { b in
                    Paths.findPDF(for: b, questionsFile: questions).flatMap { try? Data(contentsOf: $0) }
                        .map { RulebookSource(title: b.title, role: b.role, pdf: $0) }
                }
                guard sources.count == inPlay.count,
                      let joined = RulebookJoiner.join(sources, gameTitle: g.name, notInPlay: notInPlay),
                      let pdf = PDFDocument(data: joined.pdf) else { log("⚠️  \(q.id): PDF missing"); continue }
                docs[key] = (pdf, joined.contents, inPlay.map(\.title))
            }
            let (pdf, c, books) = docs[key]!
            let expected: [Int] = q.expectedBookPages.map { bp in
                bp.compactMap { p in g.bookSpecs.first { $0.id == p.book }.flatMap { c.documentPage(book: $0.title, page: p.page) } }
            } ?? (q.expectedPages ?? [])
            let cited = Set(a.steps.flatMap { $0.evidence.map(\.page) } + expected)
            let texts = cited.sorted().filter { $0 >= 1 && $0 <= pdf.pageCount }
                .map { p in (page: p, label: c.isJoined ? "page \(p) (\(c.reference(for: p).label))" : "page \(p)",
                             text: pdf.page(at: p - 1)?.string ?? "") }
            recs[i].judge = await judge.judge(question: q, answer: a, pageTexts: texts, books: books, notInPlay: c.notInPlay)
            graded += 1
            log("  \(q.id): \(recs[i].judge?.label ?? "judge failed")")
        }
        let enc = JSONEncoder()
        enc.outputFormatting = [.sortedKeys]
        let lines = try recs.map { String(decoding: try enc.encode($0), as: UTF8.self) }
        try (lines.joined(separator: "\n") + "\n").write(to: file, atomically: true, encoding: .utf8)
        let cfg = (try? String(contentsOf: dir.appendingPathComponent("config.txt"), encoding: .utf8)) ?? ""
        try Report.markdown(recs, title: "Bench report", config: cfg).write(to: dir.appendingPathComponent("report.md"), atomically: true, encoding: .utf8)
        print("judged \(graded); \(dir.appendingPathComponent("report.md").path)")
    }
}
