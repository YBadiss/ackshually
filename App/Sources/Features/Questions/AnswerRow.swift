import SwiftUI

/// An answer from before, as a row: the verdict, then the question, with a disclosure chevron.
struct AnswerRow: View {
    var verdict: String
    var question: String
    /// The answer on screen: a checkmark instead of the chevron.
    var isCurrent = false
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            HStack(spacing: theme.spacing.l) {
                VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                    Text(verdict)
                        .font(theme.font.gameTitle)
                        .foregroundStyle(theme.colors.label)
                    Text(question)
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: isCurrent ? "checkmark" : "chevron.forward")
                    .font(theme.font.footnote.weight(.semibold))
                    .foregroundStyle(isCurrent ? theme.colors.tint : theme.colors.tertiaryLabel)
                    .accessibilityHidden(true)
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isCurrent ? .isSelected : [])
    }
}

#Preview("States") {
    List {
        AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery at end of turn") {}
        AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery at end of turn", isCurrent: true) {}
        AnswerRow(verdict: "No: plants can't be traded.", question: "Can I trade a plant?") {}
    }
    .themed()
}
#Preview("AX5, dark") {
    List { AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery") {} }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
