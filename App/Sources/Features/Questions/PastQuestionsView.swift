import SwiftUI

/// The questions asked about a game, its good answers on top. A tap brings one back.
struct PastQuestionsView: View {
    var content: PastQuestionsContent
    var onSelect: (UUID) -> Void
    var onClose: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        NavigationStack {
            list
                .background(theme.colors.groupedBackground)
                .navigationTitle("Your Questions")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(role: .close, action: onClose).accessibilityIdentifier("closeQuestions")
                    }
                }
        }
        .accessibilityIdentifier("pastQuestions")
    }

    @ViewBuilder private var list: some View {
        if content.isEmpty {
            ContentUnavailableView("No Arguments Yet", systemImage: "text.bubble", description: Text("Your questions and answers show up here."))
        } else {
            List {
                if !content.good.isEmpty {
                    Section("Good Answers") { rows(content.good) }
                }
                ForEach(content.days) { day in
                    Section(day.title) { rows(day.questions) }
                }
            }
            .scrollContentBackground(.hidden)
        }
    }

    private func rows(_ questions: [PastQuestionsContent.Question]) -> some View {
        ForEach(questions) { q in
            AnswerRow(verdict: q.verdict, question: q.question, rating: q.rating, isCurrent: q.isCurrent) { onSelect(q.id) }
                .accessibilityIdentifier("question-\(q.id)")
        }
        .listRowBackground(theme.colors.card)
    }
}

#Preview("Questions") { PastQuestionsView(content: GameFixtures.questions, onSelect: { _ in }, onClose: {}).themed() }
#Preview("Dark") { PastQuestionsView(content: GameFixtures.questions, onSelect: { _ in }, onClose: {}).themed().preferredColorScheme(.dark) }
#Preview("None") { PastQuestionsView(content: PastQuestionsContent(), onSelect: { _ in }, onClose: {}).themed() }
#Preview("French, AX5") {
    PastQuestionsView(content: GameFixtures.questions, onSelect: { _ in }, onClose: {}).themed().dynamicTypeSize(.accessibility5).previewInFrench()
}
