import SwiftUI

/// A recorded answer as a row (S12 Questions, S13 Good Answers): the verdict, then the question (and the day, or
/// the rating), with a disclosure chevron. A tap shows that answer in its session.
struct AnswerRow: View {
    var verdict: String
    var question: String
    /// Under the verdict after the question: "Tonight" on the game page.
    var detail: String? = nil
    /// 👍 / 👎 shown on the session's Questions (nil: unrated or not shown).
    var rating: Bool? = nil
    /// The answer on screen (Questions): a checkmark instead of the chevron.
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
                    HStack(alignment: .firstTextBaseline, spacing: theme.spacing.xs) {
                        if let rating {
                            Image(systemName: rating ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                                .foregroundStyle(theme.colors.tint)
                                .accessibilityLabel(rating ? "Good answer" : "Bad answer")
                        }
                        Text(detail.map { "\(question) · \($0)" } ?? question)
                    }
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
        AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery at end of turn", detail: "Tonight") {}
        AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery at end of turn", rating: true, isCurrent: true) {}
        AnswerRow(verdict: "No: plants can't be traded.", question: "Can I trade a plant?", rating: false) {}
    }
    .themed()
}
#Preview("AX5, dark") {
    List { AnswerRow(verdict: "Keep 2 energy, discard 1.", question: "3 energy and a Battery", rating: true) {} }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
