import Foundation
import AckshuallyCore

/// The button under a short answer: what the whole one is, and where it's written. "See the Rule · p.12".
struct RuleLink: Equatable {
    enum Kind: Equatable { case rule, count, steps }

    /// More steps than this read as a how-to, not a ruling with its exceptions.
    static let mostRuleSteps = 4

    var kind: Kind
    var page: String?

    init(kind: Kind, page: String? = nil) {
        self.kind = kind
        self.page = page
    }

    /// nil: the answer only asks for what's missing.
    init?(_ a: LiveAnswer, contents: RulebookContents) {
        guard a.confidence != .needsMore else { return nil }
        if a.steps.contains(where: { $0.points != nil }) {
            self.init(kind: .count)
        } else if a.steps.count > Self.mostRuleSteps {
            self.init(kind: .steps)
        } else {
            self.init(kind: .rule, page: a.steps.first?.citedPages.first.map { PageReference.pageLabel(contents.reference(for: $0).page) })
        }
    }

    var title: String {
        switch kind {
        case .rule: String(localized: "See the Rule", comment: "Button under a short answer: opens the rulebook where it's written")
        case .count: String(localized: "See the Count", comment: "Button under a short answer that counted points: opens the details")
        case .steps: String(localized: "See the Steps", comment: "Button under a short answer to a how-to: opens all its steps")
        }
    }

    var label: String { [title, page].compactMap { $0 }.joined(separator: " · ") }
}
