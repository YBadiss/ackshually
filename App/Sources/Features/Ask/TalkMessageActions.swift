import SwiftUI

/// What to do with what the meeple just said, in a row under it: hear it or hush it, or try again.
/// Nothing while there is nothing to act on.
struct TalkMessageActions: View {
    var content: AskContent
    var actions: TalkActions
    @Environment(\.theme) private var theme

    var body: some View {
        switch content.state {
        case .ready, .listening, .checking, .reading(.underway): EmptyView()
        case .reading(.failed): FailureActions(onRetry: actions.retry)
        case .speaking, .answered:
            SayButton(isTalking: content.state == .speaking, action: actions.toggleVoice)
                .frame(maxWidth: .infinity, alignment: .trailing)
        case .failed(let failure):
            HStack(spacing: theme.spacing.m) {
                FailureActions(onRetry: actions.retry, onSettings: failure.opensSettings ? actions.openSettings : nil)
            }
        }
    }
}

#Preview {
    VStack(spacing: 28) { ForEach(AskFixtures.all, id: \.self) { TalkMessageActions(content: AskFixtures.content($0), actions: .none) } }
        .padding().themed()
}
