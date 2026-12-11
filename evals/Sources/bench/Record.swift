import Foundation
import AckshuallyCore

// One question's record in a run's `results.jsonl`: the format `npm run engine -- run` (Engine/) writes and
// `bench judge` / `bench report` / `bench rescore` read. Old runs made by the removed Swift `bench run` load too.

struct HighlightResult: Codable {
    var step: Int
    var page: Int
    /// Several-book games: the cited page in its own book ("Riverfolk p.4").
    var reference: String?
    var quote: String?
    var outcome: String          // matched | matched_other_page | partial | not_matched | no_quote
    var detail: String
    var matchedPage: Int?
    var errorRate: Double?
    /// Highlight rects located on the page (0 = text matched but not located: the app shows the page).
    var rects: Int?
    /// GlyphLocator's confidence in the located geometry (0–1).
    var geometryScore: Double?
    /// continuous | fragments | partial (nil in runs before layout-tolerant matching).
    var layout: String?
    /// Share of the quote found (fragments / partial).
    var coverage: Double?
    var fragments: Int?
    var box: NormalizedBox?
    var boxCheck: String?
    /// IoU with expected box (if the question has one and the page matches).
    var boxIoU: Double?
    var boxCenterInExpected: Bool?
}

extension HighlightResult {
    /// Records a matcher outcome (also used by `bench rescore`).
    mutating func apply(_ m: MatchOutcome) {
        detail = m.label
        switch m {
        case .matched(let qm): outcome = qm.layout == .partial ? "partial" : "matched"; matchedPage = qm.page; errorRate = qm.errorRate
        case .matchedOtherPage(let qm, _): outcome = "matched_other_page"; matchedPage = qm.page; errorRate = qm.errorRate
        case .notMatched(let best, _): outcome = "not_matched"; errorRate = best; matchedPage = nil
        }
        rects = m.match?.rects.count
        geometryScore = m.match?.geometryScore
        layout = m.match?.layout.rawValue
        coverage = m.match?.coverage
        fragments = m.match.map { $0.fragments.count }
    }
}

/// Page selection outcome for one question (nil when the run sent full PDFs; Swift `bench run --pages auto` runs).
struct RetrievalRecord: Codable {
    var pages: [Int]               // pages sent on the first attempt (original numbers)
    var pageCount: Int
    var fullDocument: Bool         // retrieval gave up and sent the whole PDF
    var reason: String?
    var confidence: Double
    var ranked: [Int]              // top-ranked pages, best first
    /// All expected pages were sent (nil = expected pages unknown).
    var recall: Bool?
    /// At least one expected page was sent.
    var anyExpected: Bool?
    var representation: String
    var excerptBytes: Int
    var prepareSeconds: Double
    var fellBack: Bool
    var fallbackAfter: Double?
    var discardedUsage: TokenUsage?
    var remappedPages: Int
}

struct Judgement: Codable {
    var label: String   // correct | partially_correct | incorrect
    var reason: String
    var model: String
    var usage: TokenUsage
}

struct Record: Codable {
    var id: String
    var game: String
    var question: String
    var model: String
    var mode: String
    var effort: String
    /// cold = first request on this PDF (cache write); warm = later new question; followup = in a chain.
    var position: String
    var status: String          // ok | invalid_output | timeout | api_error | skipped
    var error: String?
    var tFirstToken: Double?
    var tRestated: Double?
    var tVerdict: Double?
    var tFirstEvidence: Double?
    var tFirstStep: Double?
    /// Step 1's highlight is ready (Engine/ highlights in the answer stream). Kept so `bench judge` doesn't drop it.
    var tFirstHighlight: Double?
    var tTotal: Double?
    var usage: TokenUsage?
    var costUSD: Double?
    var answer: Answer?
    var rawText: String?
    var judge: Judgement?
    /// nil = expected pages TODO.
    var evidencePageCorrect: Bool?
    var highlights: [HighlightResult]
    var expectedVerdict: String
    var tags: [String]
    var retrieval: RetrievalRecord?
    /// Several-book games: titles of the books sent (core + ticked add-ons), and the sent PDF's size.
    var books: [String]?
    var documentBytes: Int?
}

func log(_ s: String) {
    FileHandle.standardError.write(Data((s + "\n").utf8))
}
