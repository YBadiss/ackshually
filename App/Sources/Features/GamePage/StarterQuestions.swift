import SwiftUI
import AckshuallyCore

/// Chess's page (S13), first: questions to tap, which are asked for real in the session under way or a new one.
struct StarterQuestions: View {
    var questions: [String]
    /// The books are being opened for a question: no other tap.
    var isOpening = false
    var onAsk: (String) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.m) {
            PageHeading("Start an Argument")
            GroupedSection {
                ForEach(questions, id: \.self) { question in
                    Button { onAsk(question) } label: {
                        HStack(spacing: theme.spacing.l) {
                            Text(question)
                                .font(theme.font.gameTitle)
                                .foregroundStyle(theme.colors.label)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Image(systemName: "chevron.forward")
                                .font(theme.font.footnote.weight(.semibold))
                                .foregroundStyle(theme.colors.tertiaryLabel)
                                .accessibilityHidden(true)
                        }
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("starterQuestion")
                }
            }
            .disabled(isOpening)
        }
        .padding(.horizontal, theme.spacing.sheetMargin)
    }
}

#Preview { StarterQuestions(questions: LibraryEntry.starterQuestions) { _ in }.themed() }
#Preview("AX5, dark") {
    ScrollView { StarterQuestions(questions: LibraryEntry.starterQuestions) { _ in } }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
#Preview("French") { StarterQuestions(questions: LibraryEntry.starterQuestions) { _ in }.themed().previewInFrench() }
