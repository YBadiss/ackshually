import Foundation
import AckshuallyCore

let usage = """
usage:
  bench report DIR                 regenerate DIR/report.md from DIR/results.jsonl
  bench fixture [PATH]             (re)generate the fake test rulebook PDF
  bench match PDF PAGE "QUOTE"     debug the quote matcher on one quote
  bench match-set [FILE] [--render DIR]
                                   matcher regression set (default fixtures/match-set.json); exits 1 on
                                   an unexpected outcome; --render: page images with the rects
  bench rescore DIR [--out DIR] [--questions FILE] [--render DIR] [--continuous-only]
                                   offline: re-match a recorded run's quotes with the current matcher
  bench pages PDF                  print per-page text-layer status
  bench judge DIR [--questions FILE] [--judge-model ID]
                                   grade a run's ungraded records (e.g. one made by Engine/) and rewrite its report
  bench sort [--set FILE] [--model ID] [--base-url URL] [--out DIR]
                                   rulebook sorter (S14) on questions/sort-set.json: grouping, role and
                                   not-a-rulebook flag per file, empty library and with existing games

Question sets default to questions/m1.json (paths relative to evals/ or the repo root). Answers come from
Engine/ (`npm run engine -- run`, `conv-eval`); this tool grades and inspects them.
"""

var args = Array(CommandLine.arguments.dropFirst())
guard let cmd = args.first else { print(usage); exit(1) }
args.removeFirst()

@MainActor func flag(_ name: String) -> Bool {
    if let i = args.firstIndex(of: name) { args.remove(at: i); return true }
    return false
}
@MainActor func option(_ name: String) -> String? {
    guard let i = args.firstIndex(of: name), i + 1 < args.count else { return nil }
    let v = args[i + 1]
    args.removeSubrange(i...(i + 1))
    return v
}

let benchDir: URL = {
    // Works from evals/ or from the repo root.
    let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
    if FileManager.default.fileExists(atPath: cwd.appendingPathComponent("questions").path) { return cwd }
    return cwd.appendingPathComponent("evals")
}()

func resolveLocal(_ p: String) -> URL {
    if p.hasPrefix("/") { return URL(fileURLWithPath: p) }
    let cwdURL = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent(p)
    if FileManager.default.fileExists(atPath: cwdURL.path) { return cwdURL }
    return benchDir.appendingPathComponent(p)
}

let fixturePath = benchDir.appendingPathComponent("fixtures/fake-rulebook.pdf")

/// The server takes only session tokens: the developer token is exchanged once at /v1/auth/dev (sessions last
/// SESSION_TTL_MINUTES, 60 by default, so a longer run needs a new one).
func serverSession(_ baseURL: URL, devToken: String) async throws -> Credential {
    .appToken(try await AuthClient(baseURL: baseURL, platform: .dev).dev(token: devToken).token)
}

switch cmd {
case "fixture":
    let url = args.first.map(resolveLocal) ?? fixturePath
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    try FixtureRulebook.write(to: url)
    print("wrote \(url.path)")

case "match":
    let renderTo = option("--render").map(resolveLocal)
    guard args.count >= 3, let page = Int(args[1]), let m = QuoteMatcher(url: resolveLocal(args[0])) else { print(usage); exit(1) }
    let r = m.match(quote: args[2], page: page)
    print(r.label)
    if let q = r.match {
        print(String(format: "error rate %.3f, %d rect(s), geometry %@", q.errorRate, q.rects.count,
                     q.geometryScore.map { String(format: "%.2f", $0) } ?? "not located"))
        for b in q.rects { print(String(format: "  x=%.3f y=%.3f w=%.3f h=%.3f", b.x, b.y, b.w, b.h)) }
        print("text: \(q.matchedText)")
        if q.layout != .continuous {
            print(String(format: "layout %@, coverage %.2f, block density %.2f", q.layout.rawValue, q.coverage, q.layoutScore ?? 0))
            for f in q.fragments {
                print("  fragment (\(f.rects.count) rect(s), geometry \(f.geometryScore.map { String(format: "%.2f", $0) } ?? "not located")): \(f.text.debugDescription)")
            }
        }
        if let r = renderTo, let page = m.document.page(at: q.page - 1), !q.rects.isEmpty {
            try MatchTools.render(page, boxes: q.rects, to: r)
            print("rendered \(r.path)")
        }
    }

case "match-set":
    let render = option("--render").map(resolveLocal)
    let file = resolveLocal(args.first ?? "fixtures/match-set.json")
    let failures = try MatchTools.runSet(file, renderDir: render)
    exit(failures == 0 ? 0 : 1)

case "rescore":
    let questions = resolveLocal(option("--questions") ?? "questions/m1.json")
    let render = option("--render").map(resolveLocal)
    let continuousOnly = flag("--continuous-only")
    let outArg = option("--out")
    guard let d = args.first else { print(usage); exit(1) }
    let dir = resolveLocal(d)
    let out = outArg.map(resolveLocal) ?? benchDir.appendingPathComponent("out/rescore-\(dir.lastPathComponent)")
    try MatchTools.rescore(dir, questions: questions, out: out, renderDir: render, continuousOnly: continuousOnly)

case "pages":
    guard let p = args.first, let m = QuoteMatcher(url: resolveLocal(p)) else { print(usage); exit(1) }
    for i in 1...m.pageCount {
        let n = m.document.page(at: i - 1)?.string?.count ?? 0
        print("p.\(i): \(m.hasTextLayer(page: i) ? "text" : "NO TEXT LAYER") (\(n) chars)")
    }

case "judge":
    guard let d = args.first, let key = ProcessInfo.processInfo.environment["ANTHROPIC_API_KEY"] else {
        print("bench judge DIR needs ANTHROPIC_API_KEY"); exit(2)
    }
    let questions = resolveLocal(option("--questions") ?? "questions/m1.json")
    try await JudgeCommand.run(dir: resolveLocal(d), questions: questions,
                               judgeModel: option("--judge-model") ?? "claude-sonnet-5-5", apiKey: key)

case "report":
    guard let d = args.first else { print(usage); exit(1) }
    let dir = resolveLocal(d)
    let recs = Report.load(dir.appendingPathComponent("results.jsonl"))
    let cfg = (try? String(contentsOf: dir.appendingPathComponent("config.txt"), encoding: .utf8)) ?? ""
    try Report.markdown(recs, title: "Bench report", config: cfg).write(to: dir.appendingPathComponent("report.md"), atomically: true, encoding: .utf8)
    print(dir.appendingPathComponent("report.md").path)

case "sort":
    let set = resolveLocal(option("--set") ?? "questions/sort-set.json")
    let model = option("--model") ?? RulebookSorter.model
    let baseURL = URL(string: option("--base-url") ?? "https://api.anthropic.com")!
    let stamp: String = { let f = DateFormatter(); f.dateFormat = "yyyyMMdd-HHmmss"; return f.string(from: Date()) }()
    let outDir = option("--out").map(resolveLocal) ?? benchDir.appendingPathComponent("out/\(stamp)-sort-\(model)")
    if !args.isEmpty { print("unknown arguments: \(args)\n\n\(usage)"); exit(1) }
    let env = ProcessInfo.processInfo.environment
    let credential: Credential
    if let t = env["ACKSHUALLY_DEV_TOKEN"], !t.isEmpty, baseURL.host != "api.anthropic.com" {
        credential = try await serverSession(baseURL, devToken: t)
    } else if let k = env["ANTHROPIC_API_KEY"], !k.isEmpty {
        credential = .apiKey(k)
    } else {
        log("⏸  ANTHROPIC_API_KEY is not set — nothing was sent. Export it and re-run the same command.")
        exit(2)
    }
    let repo = benchDir.deletingLastPathComponent()
    let rows = try await SortSet.run(spec: set, resolve: { repo.appending(path: $0) }, credential: credential,
                                     baseURL: baseURL, model: model, outDir: outDir)
    let config = "- Date: \(Date())\n- Set: `\(set.lastPathComponent)` · model `\(model)` · \(baseURL.host ?? "")\n- Input per file: name, PDF title, page count, first \(RulebookSorter.File.pagesRead) pages' text (≤\(RulebookSorter.File.textLimit) chars); no PDF"
    try SortSet.report(rows, config: config).write(to: outDir.appending(path: "report.md"), atomically: true, encoding: .utf8)
    print(outDir.appending(path: "report.md").path)
    exit(rows.allSatisfy(\.right) ? 0 : 1)

default:
    print(usage)
    exit(1)
}
