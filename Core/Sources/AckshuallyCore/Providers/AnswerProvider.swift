import Foundation

/// What the UI receives while an answer streams. Order mirrors SPEC §3.
public enum AnswerEvent: Sendable {
    /// First output token of the visible answer (after any model thinking).
    case firstToken
    case restatedQuestion(String)
    case verdict(String)
    case confidence(Confidence)
    /// The short answer (`AnswerRequest.spoken`), before the steps.
    case spokenAnswer(String)
    case branch(Branch)
    /// A single evidence item became available (step index, evidence index).
    case evidence(step: Int, index: Int, Evidence)
    case step(index: Int, Step)
    /// Where an evidence item lands on the page, computed by the answer engine on the server
    /// (`ServerEngineProvider`): right after its `.evidence` (steps) or its `.branch` (branch steps). nil outcome:
    /// evidence without a quote. Providers that don't place highlights never send it (the app matches itself).
    case highlight(Evidence, MatchOutcome?)
    case completed(AnswerResult)
}

public struct TokenUsage: Codable, Sendable, Equatable {
    public var inputTokens: Int = 0
    public var outputTokens: Int = 0
    public var cacheCreationInputTokens: Int = 0
    public var cacheReadInputTokens: Int = 0
    /// Part of `cacheCreationInputTokens` written with the 1-hour TTL (billed 2x input instead of 1.25x).
    public var cacheCreation1hInputTokens: Int = 0

    public init(inputTokens: Int = 0, outputTokens: Int = 0, cacheCreationInputTokens: Int = 0, cacheReadInputTokens: Int = 0,
                cacheCreation1hInputTokens: Int = 0) {
        self.inputTokens = inputTokens
        self.outputTokens = outputTokens
        self.cacheCreationInputTokens = cacheCreationInputTokens
        self.cacheReadInputTokens = cacheReadInputTokens
        self.cacheCreation1hInputTokens = cacheCreation1hInputTokens
    }

    // Tolerant decoding: results recorded before the 1-hour field existed still load.
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        inputTokens = try c.decodeIfPresent(Int.self, forKey: .inputTokens) ?? 0
        outputTokens = try c.decodeIfPresent(Int.self, forKey: .outputTokens) ?? 0
        cacheCreationInputTokens = try c.decodeIfPresent(Int.self, forKey: .cacheCreationInputTokens) ?? 0
        cacheReadInputTokens = try c.decodeIfPresent(Int.self, forKey: .cacheReadInputTokens) ?? 0
        cacheCreation1hInputTokens = try c.decodeIfPresent(Int.self, forKey: .cacheCreation1hInputTokens) ?? 0
    }

    public static func + (a: TokenUsage, b: TokenUsage) -> TokenUsage {
        TokenUsage(inputTokens: a.inputTokens + b.inputTokens,
                   outputTokens: a.outputTokens + b.outputTokens,
                   cacheCreationInputTokens: a.cacheCreationInputTokens + b.cacheCreationInputTokens,
                   cacheReadInputTokens: a.cacheReadInputTokens + b.cacheReadInputTokens,
                   cacheCreation1hInputTokens: a.cacheCreation1hInputTokens + b.cacheCreation1hInputTokens)
    }
}

public struct AnswerResult: Sendable {
    /// Parsed answer, nil when output was invalid.
    public var answer: Answer?
    /// Visible text the model produced (replayed as conversation context for follow-ups).
    public var rawText: String
    public var usage: TokenUsage
    public var model: String
    public var stopReason: String?
    /// Set when the output could not be turned into an `Answer`.
    public var parseError: String?

    public init(answer: Answer?, rawText: String, usage: TokenUsage, model: String, stopReason: String?, parseError: String?) {
        self.answer = answer
        self.rawText = rawText
        self.usage = usage
        self.model = model
        self.stopReason = stopReason
        self.parseError = parseError
    }
}

public struct AnswerRequest: Sendable {
    public var pdf: Data
    public var documentTitle: String
    public var question: String
    public var photos: [QuestionPhoto] = []
    /// The most recent turns sent with a question; older ones cost tokens and rarely matter, and the server
    /// keeps at most this many (`Server/src/engine.ts` `MAX_HISTORY_TURNS`).
    public static let maxHistoryTurns = 10
    /// Past `maxHistoryTurns`, the oldest turns are dropped this many at a time, so the first turn sent stays
    /// the same for several questions: everything after it is the request before, read from the prompt cache
    /// (a window sliding by one changed the start of the conversation, and so the whole prompt, every question).
    public static let historyDropStep = 5

    /// The turns sent for a session of `turns`: all of them up to `maxHistoryTurns`, then the most recent 6 to 10,
    /// the start moving every `historyDropStep` questions (`Server/src/engine.ts` `keptHistory`).
    public static func keptHistory(_ turns: [Turn]) -> [Turn] {
        guard turns.count > maxHistoryTurns else { return turns }
        let drop = (turns.count - maxHistoryTurns + historyDropStep - 1) / historyDropStep * historyDropStep
        return Array(turns.dropFirst(drop))
    }

    /// Prior turns in this session, oldest first: `keptHistory` of them (the same ones the server keeps).
    public var history: [Turn] {
        didSet { if history.count > Self.maxHistoryTurns { history = Self.keptHistory(history) } }
    }
    /// The game's books in play (S13): `pdf` is them joined, and this is its table of contents and page map.
    /// nil = one rulebook and nothing else (the request is exactly the single-book one).
    public var contents: RulebookContents?
    /// The books in play, each on its own (S13), for a provider that joins them itself (the server's engine:
    /// each book is uploaded once and reused across sets). nil: `pdf` is the one book.
    public var sources: [RulebookSource]?
    /// The language the answer is written in (#102): ISO 639-1, the app's language. Quotes stay in the book's
    /// language. nil: no instruction (evals).
    public var answerLanguage: String?
    /// The answer comes with a short one, written to be heard (`Answer.spokenAnswer`). False: evals.
    public var spoken = false
    /// Asked out loud. The answer is the same; the server counts what it costs apart.
    public var aloud = false

    public init(pdf: Data, documentTitle: String, question: String, history: [Turn] = [],
                contents: RulebookContents? = nil, sources: [RulebookSource]? = nil) {
        self.sources = sources
        self.pdf = pdf
        self.documentTitle = documentTitle
        self.question = question
        self.history = Self.keptHistory(history)
        self.contents = contents
    }
}

/// Provider-agnostic interface (SPEC §1 #15): the server (`ServerEngineProvider`), the demo, and test scripts.
public protocol AnswerProvider: Sendable {
    func answer(_ request: AnswerRequest) -> AsyncThrowingStream<AnswerEvent, Error>
}
