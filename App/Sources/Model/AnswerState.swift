import Foundation
import Observation
import AckshuallyCore

enum SheetDetent: CaseIterable { case collapsed, medium, expanded }

enum AnswerPhase: Equatable {
    /// Sent, nothing back yet (M1: first token ≈4–5 s on a full rulebook).
    case waiting
    case streaming
    case done
    /// What went wrong, and whether Settings is where to fix it.
    case failed(AnswerFailure)
}

/// The answer as it streams in (spec §4 order) and once complete.
struct LiveAnswer: Identifiable {
    /// A recorded answer keeps its session turn's id (ratings are keyed on it; #51 memories will point at it).
    var id = UUID()
    var question: String
    var photos: [QuestionPhoto] = []
    /// As a turn keeps them.
    var photoIDs: [String]? { photos.isEmpty ? nil : photos.map(\.id) }
    /// When it was asked (a recorded turn's time).
    var asked = Date.now
    var restated: String?
    var verdict: String?
    var confidence: Confidence?
    /// The short answer, written to be read at a glance or heard.
    var spokenAnswer: String?
    var branches: [Branch] = []
    var assumptions: [String] = []
    var steps: [Step] = []
    var complete = false
    var stopped = false

    /// Cited pages, ascending ("It's in the rules · p.12, p.14").
    var pages: [Int] { Self.pages(of: steps) }

    static func pages(of steps: [Step]) -> [Int] { Array(Set(steps.flatMap { $0.evidence.map(\.page) })).sorted() }

    init(question: String, photos: [QuestionPhoto] = []) {
        self.question = question
        self.photos = photos
    }

    /// A session's recorded answer, shown again (S12).
    init(_ turn: SessionTurn) {
        self.init(id: turn.id, question: turn.question, asked: turn.asked, answer: turn.answer)
        photos = (turn.photos ?? []).map(QuestionPhoto.init(id:))
    }

    init(id: UUID = UUID(), question: String, asked: Date = .now, answer a: Answer) {
        self.id = id
        self.question = question
        self.asked = asked
        restated = a.restatedQuestion
        verdict = a.verdict
        confidence = a.confidence
        spokenAnswer = a.spokenAnswer
        branches = a.branches
        assumptions = a.assumptions
        steps = a.steps
        complete = true
    }
}

/// One card in the step carousel.
enum CardID: Hashable {
    case step(Int)
    /// Placeholder peeking while later steps stream.
    case loading
    /// A branch without steps of its own (answers from before `branches[].steps`): one card.
    case branch(Int)
    /// Step `step` of branch `branch` (contract v2: a branch carries its own steps).
    case branchStep(branch: Int, step: Int)
}

enum ZoomMode { case evidence, page }

/// Where a piece of evidence lands on the PDF (spec §4 "Placing a highlight", M2 subset).
struct Highlight: Equatable, Sendable {
    enum Kind: Equatable, Sendable {
        /// Word rects from QuoteMatcher (one per line).
        case words([NormalizedBox])
        /// Figure box outline.
        case box(NormalizedBox)
        /// No usable match/box: show the whole page.
        case wholePage
    }
    var page: Int
    var kind: Kind
    /// Small caption shown on the PDF, e.g. "See the figure on this page".
    var note: String?
    /// How it was matched (Answer details, debug log).
    var match = MatchInfo(result: .matched, detail: "matched")
}

/// What the PDF view should show now. A new `token` re-applies it (double-tap, next quote).
struct PDFFocus: Equatable {
    var token: Int
    var highlight: Highlight
    var zoom: ZoomMode
}
