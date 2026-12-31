import Foundation
import AckshuallyCore

/// How each confidence level reads on the proof line.
extension Confidence {
    var symbol: String {
        switch self {
        case .stated: "checkmark.seal.fill"
        case .inferred: "exclamationmark.triangle.fill"
        case .notCovered, .needsMore: "questionmark.circle.fill"
        }
    }

    var phrase: String {
        switch self {
        case .stated: String(localized: "It's in the rules", comment: "Proof line under the verdict: the rulebook says it")
        case .inferred: String(localized: "Worked out from the rules", comment: "Proof line: deduced, not written as such")
        case .notCovered: String(localized: "The rules don't say", comment: "Proof line: the rulebook doesn't say")
        case .needsMore: String(localized: "Tell me a bit more", comment: "Answer Details: no answer yet, something is missing from the question")
        }
    }
}
