import SwiftUI

/// What to do with what the meeple just said, in a row under it: hear it or hush it and see the rule, or try again.
/// Nothing while there is nothing to act on.
struct AskMessageActions: View {
    var content: AskContent
    var actions: AskActions
    @Environment(\.theme) private var theme

    var body: some View {
        switch content.state {
        case .ready, .listening, .checking: EmptyView()
        case .speaking, .answered:
            HStack(spacing: theme.spacing.m) {
                SayButton(isTalking: content.state == .speaking, action: actions.toggleVoice)
                Spacer(minLength: 0)
                if let rule = content.rule { RuleButton(rule: rule, action: actions.seeRule) }
            }
        case .failed(let failure):
            HStack(spacing: theme.spacing.m) {
                FailureActions(onRetry: actions.retry, onSettings: failure.opensSettings ? actions.openSettings : nil)
            }
        }
    }
}

#Preview {
    VStack(spacing: 28) { ForEach(AskFixtures.all, id: \.self) { AskMessageActions(content: AskFixtures.content($0), actions: .none) } }
        .padding().themed()
}
