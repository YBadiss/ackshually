import Foundation

/// A question plus what came back. `rawAssistantText` is what gets replayed as conversation context.
public struct Turn: Codable, Sendable {
    public var question: String
    /// Its photos' ids (`QuestionPhoto`); nil: none.
    public var photos: [String]?
    public var answer: Answer?
    public var rawAssistantText: String

    public init(question: String, photos: [String]? = nil, answer: Answer?, rawAssistantText: String) {
        self.question = question
        self.photos = photos
        self.answer = answer
        self.rawAssistantText = rawAssistantText
    }
}

// MARK: - Answer contract (SPEC §3). Property order == streaming order.

public enum Confidence: String, Codable, Sendable {
    case stated
    case inferred
    case notCovered = "not_covered"
    /// No answer yet: the verdict says what is missing.
    case needsMore = "needs_more"
}

public struct Answer: Codable, Sendable, Equatable {
    public var restatedQuestion: String
    public var verdict: String
    public var confidence: Confidence
    /// The short answer, written to be heard; nil for an answer from before it was always asked for.
    public var spokenAnswer: String?
    public var branches: [Branch]
    public var assumptions: [String]
    public var steps: [Step]
    public var needsWeb: Bool

    enum CodingKeys: String, CodingKey {
        case restatedQuestion = "restated_question"
        case verdict, confidence, branches, assumptions, steps
        case spokenAnswer = "spoken_answer"
        case needsWeb = "needs_web"
    }

    public init(restatedQuestion: String, verdict: String, confidence: Confidence, spokenAnswer: String? = nil,
                branches: [Branch] = [], assumptions: [String] = [], steps: [Step] = [], needsWeb: Bool = false) {
        self.restatedQuestion = restatedQuestion
        self.verdict = verdict
        self.confidence = confidence
        self.spokenAnswer = spokenAnswer
        self.branches = branches
        self.assumptions = assumptions
        self.steps = steps
        self.needsWeb = needsWeb
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        restatedQuestion = try c.decode(String.self, forKey: .restatedQuestion)
        verdict = try c.decode(String.self, forKey: .verdict)
        confidence = try c.decode(Confidence.self, forKey: .confidence)
        spokenAnswer = try c.decodeIfPresent(String.self, forKey: .spokenAnswer)
        branches = try c.decodeIfPresent([Branch].self, forKey: .branches) ?? []
        assumptions = try c.decodeIfPresent([String].self, forKey: .assumptions) ?? []
        steps = try c.decodeIfPresent([Step].self, forKey: .steps) ?? []
        needsWeb = try c.decodeIfPresent(Bool.self, forKey: .needsWeb) ?? (confidence == .inferred || confidence == .notCovered)
    }
}

/// An alternative outcome when the verdict depends on something the player didn't say.
/// `steps` (usually one) carry the evidence for that case; answers from before the field
/// existed decode with none.
public struct Branch: Codable, Sendable, Equatable {
    public var condition: String
    public var verdict: String
    public var steps: [Step]

    public init(condition: String, verdict: String, steps: [Step] = []) {
        self.condition = condition
        self.verdict = verdict
        self.steps = steps
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        condition = try c.decode(String.self, forKey: .condition)
        verdict = try c.decode(String.self, forKey: .verdict)
        steps = try c.decodeIfPresent([Step].self, forKey: .steps) ?? []
    }
}

public struct Step: Codable, Sendable, Equatable {
    /// Short label for the card caption ("General rule", "Battery exception"). Optional: older
    /// answers and the citations mode have none.
    public var title: String?
    public var text: String
    /// What it scores, when the question was to count points.
    public var points: Int?
    public var evidence: [Evidence]

    public init(title: String? = nil, text: String, points: Int? = nil, evidence: [Evidence]) {
        self.title = title
        self.text = text
        self.points = points
        self.evidence = evidence
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let t = try c.decodeIfPresent(String.self, forKey: .title)?.trimmingCharacters(in: .whitespacesAndNewlines)
        title = (t?.isEmpty ?? true) ? nil : t
        text = try c.decode(String.self, forKey: .text)
        points = try c.decodeIfPresent(Int.self, forKey: .points)
        evidence = try c.decodeIfPresent([Evidence].self, forKey: .evidence) ?? []
    }

    /// Same step with every evidence item transformed (page remapping, normalization).
    public func mapEvidence(_ f: (Evidence) -> Evidence) -> Step {
        var s = self
        s.evidence = evidence.map(f)
        return s
    }
}

public struct Evidence: Codable, Sendable, Equatable {
    /// 1-based page number in the PDF.
    public var page: Int
    /// Exact passage from the page (to be matched to word coordinates). Empty for pure figures.
    public var quote: String?
    /// Optional figure region, normalized 0–1, origin top-left of the page.
    public var box: NormalizedBox?

    public init(page: Int, quote: String?, box: NormalizedBox? = nil) {
        self.page = page
        self.quote = quote
        self.box = box
    }
}

public struct NormalizedBox: Codable, Sendable, Equatable {
    public var x: Double
    public var y: Double
    public var w: Double
    public var h: Double

    public init(x: Double, y: Double, w: Double, h: Double) {
        self.x = x; self.y = y; self.w = w; self.h = h
    }

    public var area: Double { w * h }

    public func iou(_ o: NormalizedBox) -> Double {
        let ix = max(0, min(x + w, o.x + o.w) - max(x, o.x))
        let iy = max(0, min(y + h, o.y + o.h) - max(y, o.y))
        let inter = ix * iy
        let union = area + o.area - inter
        return union > 0 ? inter / union : 0
    }

    public var center: (Double, Double) { (x + w / 2, y + h / 2) }

    public func contains(x px: Double, y py: Double) -> Bool {
        px >= x && px <= x + w && py >= y && py <= y + h
    }
}

extension Evidence {
    /// An empty quote is no quote.
    func normalized() -> Evidence {
        var e = self
        if let q = e.quote, q.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e.quote = nil }
        return e
    }
}
