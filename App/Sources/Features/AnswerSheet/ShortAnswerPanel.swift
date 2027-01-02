import SwiftUI

/// Over a rulebook, before See the Rule: the same words as on the ask screen, in a panel low enough to leave the page
/// readable.
struct ShortAnswerPanel: View {
    var content: AskContent
    var actions: AskActions
    var onClose: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.m) {
            HStack(alignment: .top, spacing: theme.spacing.l) {
                SmallMeeple(mood: Meeple.Mood(content.state))
                AskMessage(content: content, actions: actions)
                CloseAnswerButton(action: onClose)
            }
            AskMessageActions(content: content, actions: actions)
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("shortAnswerPanel")
    }
}

#Preview {
    ScrollView {
        VStack(spacing: 30) { ForEach(AskFixtures.all, id: \.self) { ShortAnswerPanel(content: AskFixtures.content($0), actions: .none) {} } }.padding()
    }
    .themeBackground(\.sheet).themed()
}
#Preview("AX5, dark") {
    ScrollView { ShortAnswerPanel(content: AskFixtures.content(.answered), actions: .none) {}.padding() }
        .themeBackground(\.sheet).themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
