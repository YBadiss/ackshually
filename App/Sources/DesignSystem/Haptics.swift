import SwiftUI

/// Which system haptic each event plays (#30, HIG › Playing haptics: the system feedback for the matching
/// event, sparingly). Views attach them with `.sensoryFeedback(trigger:)`; they respect the System Haptics
/// setting by themselves. 👍/👎 (selection) is a plain trigger at its view.
enum Haptics {
    /// The verdict landing after the wait (success) or the answer failing (error). Nothing when a stored answer
    /// is shown again, a branch is picked, or the answer is cleared.
    static func answer(from old: HeaderContent.State?, to new: HeaderContent.State?) -> SensoryFeedback? {
        switch new {
        case .answered: old == .arriving ? .success : nil
        case .failed: old == new ? nil : .error
        case .arriving, nil: nil
        }
    }

    /// The microphone goes on (impact), the question goes out (success), it can't be answered (error).
    static func asking(from old: AskContent.State, to new: AskContent.State) -> SensoryFeedback? {
        switch new {
        case .listening: { if case .listening = old { nil } else { .impact(weight: .medium) } }()
        case .checking: old == .speaking || old == .answered ? nil : .success
        case .failed: .error
        case .ready, .speaking, .answered: nil
        }
    }

    /// The step shelf snapped from one card to another (not the first card appearing, nor the loading card).
    static func cardSnapped(from old: CardID?, to new: CardID?) -> Bool {
        guard let old, let new, old != new else { return false }
        return old != .loading && new != .loading
    }
}
