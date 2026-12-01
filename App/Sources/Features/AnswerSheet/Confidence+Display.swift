import Foundation
import AckshuallyCore

/// How each confidence level reads on the proof line.
extension Confidence {
    var symbol: String {
        switch self {
        case .stated: "checkmark.seal.fill"
        case .inferred: "exclamationmark.triangle.fill"
        case .notCovered: "questionmark.circle.fill"
        }
    }

    var phrase: String {
        switch self {
        case .stated: String(localized: "Stated in the rules", comment: "Proof line under the verdict: the rulebook says it")
        case .inferred: String(localized: "Inferred from the rules", comment: "Proof line: deduced, not written as such")
        case .notCovered: String(localized: "Not covered by the rules", comment: "Proof line: the rulebook doesn't say")
        }
    }
}
