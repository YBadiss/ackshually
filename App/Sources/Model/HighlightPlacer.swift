import Foundation
import AckshuallyCore

/// Evidence → where it lands on the PDF, and why.
enum HighlightPlacer {
    /// Note shown on the PDF when a quote didn't match: absence of a spotlight is never silent.
    static var notFoundNote: String { String(localized: "Passage not found · showing the whole page", comment: "Note on the PDF when the cited quote wasn't found") }
    static var notLocatedNote: String { String(localized: "Passage is on this page · couldn't mark it", comment: "Note on the PDF") }
    /// Note when only part of the quote was found and spotlit (spec §4: partial beats whole page).
    static var partialNote: String { String(localized: "Part of the passage highlighted", comment: "Note on the PDF") }

    /// Spec §4 order, M2 subset: quote match (continuous, then fragments, then partial) → box (if
    /// sane) → whole page, with a note saying which. Vision OCR and the repair call are later work.
    static func place(_ e: Evidence, matcher: QuoteMatcher) -> Highlight {
        let page = min(max(e.page, 1), max(matcher.pageCount, 1))
        let quote = e.quote.flatMap { $0.trimmingCharacters(in: .whitespaces).isEmpty ? nil : $0 }
        return place(e, outcome: quote.map { matcher.match(quote: $0, page: page) }, pageCount: matcher.pageCount)
    }

    /// The same, from a match outcome computed elsewhere (the server's answer engine). nil: no quote to match.
    static func place(_ e: Evidence, outcome: MatchOutcome?, pageCount: Int) -> Highlight {
        let page = min(max(e.page, 1), max(pageCount, 1))
        var quoteInfo: MatchInfo?
        if let outcome {
            if let m = outcome.match {
                var info = MatchInfo(result: m.layout == .partial ? .partial : m.page == page ? .matched : .matchedOtherPage,
                                     detail: outcome.label, matchedPage: m.page, errorRate: m.errorRate, geometryScore: m.geometryScore,
                                     rects: m.rects.count, layout: m.layout, coverage: m.coverage, fragments: m.fragments.count)
                if m.rects.isEmpty {
                    info.result = .matchedNotLocated
                    info.detail = "matched, position not located"
                    return Highlight(page: m.page, kind: .wholePage, note: notLocatedNote, match: info)
                }
                return Highlight(page: m.page, kind: .words(m.rects), note: m.layout == .partial ? partialNote : nil, match: info)
            }
            if case .notMatched(let best, let reason) = outcome {
                quoteInfo = MatchInfo(result: .notMatched, detail: "not matched (\(reason))", errorRate: best)
            }
        }
        if let b = e.box {
            let check = QuoteMatcher.check(box: b)
            if check == .ok {
                return Highlight(page: page, kind: .box(b), match: MatchInfo(result: .figureBox, detail: "figure box", rects: 1))
            }
            let note = b.center.1 < 0.5 ? String(localized: "See the diagram, upper half", comment: "Note on the PDF: the cited figure is in the page's upper half")
                : String(localized: "See the diagram, lower half", comment: "Note on the PDF: the cited figure is in the page's lower half")
            return Highlight(page: page, kind: .wholePage, note: note,
                             match: quoteInfo ?? MatchInfo(result: .figureNoBox, detail: "box \(check.rawValue)"))
        }
        if let quoteInfo {
            return Highlight(page: page, kind: .wholePage, note: notFoundNote, match: quoteInfo)
        }
        return Highlight(page: page, kind: .wholePage, note: String(localized: "See the figure on this page", comment: "Note on the PDF"),
                         match: MatchInfo(result: .figureNoBox, detail: "no quote, no box"))
    }
}
