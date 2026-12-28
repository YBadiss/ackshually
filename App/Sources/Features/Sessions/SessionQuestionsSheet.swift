import SwiftUI

/// S12 · ⋯ → Questions: the session's questions in the order asked, each with its verdict and rating; a tap shows
/// that answer on the sheet (follow-ups continue the session whichever answer is shown). End Session for an ongoing
/// session. Read-only otherwise, so it closes with ✕.
struct SessionQuestionsSheet: View {
    var content: SessionQuestionsContent
    var onSelect: (UUID) -> Void
    var onEnd: () -> Void
    var onClose: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        NavigationStack {
            Group {
                if content.questions.isEmpty {
                    ContentUnavailableView("No Arguments Yet", systemImage: "text.bubble",
                                           description: Text("Your questions and answers show up here."))
                } else {
                    List {
                        Section {
                            ForEach(content.questions) { q in
                                AnswerRow(verdict: q.verdict, question: q.question, rating: q.rating, isCurrent: q.isCurrent) {
                                    onSelect(q.id)
                                }
                                .accessibilityIdentifier("question-\(q.id)")
                            }
                        } footer: {
                            if !content.isOngoing { Text("This one's over. Resume it for a rematch.") }
                        }
                        .listRowBackground(theme.colors.card)
                    }
                    .scrollContentBackground(.hidden)
                }
            }
            .background(theme.colors.groupedBackground)
            .navigationTitle("Questions")
            .navigationSubtitle(content.subtitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close, action: onClose).accessibilityIdentifier("closeQuestions")
                }
                if content.isOngoing {
                    ToolbarItem(placement: .primaryAction) {
                        Button("End Session", systemImage: "stop.circle", action: onEnd)
                            .accessibilityIdentifier("questionsEndSession")
                    }
                }
            }
        }
        .accessibilityIdentifier("sessionQuestions")
    }
}

#Preview("Ongoing") {
    Color.clear.sheet(isPresented: .constant(true)) {
        SessionQuestionsSheet(content: GamePageFixtures.questions, onSelect: { _ in }, onEnd: {}, onClose: {}).themed()
    }
}
#Preview("Past, dark") {
    SessionQuestionsSheet(content: GamePageFixtures.pastQuestions, onSelect: { _ in }, onEnd: {}, onClose: {})
        .themed().preferredColorScheme(.dark)
}
#Preview("Empty") {
    SessionQuestionsSheet(content: .init(day: "Tonight", started: "21:04", questions: [], isOngoing: true),
                          onSelect: { _ in }, onEnd: {}, onClose: {}).themed()
}
#Preview("AX5") {
    SessionQuestionsSheet(content: GamePageFixtures.questions, onSelect: { _ in }, onEnd: {}, onClose: {})
        .themed().dynamicTypeSize(.accessibility5)
}
