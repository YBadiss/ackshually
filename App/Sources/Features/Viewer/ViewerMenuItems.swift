import SwiftUI

/// What the viewer's ⋯ menu holds (`ViewerMenu`).
struct ViewerMenuItems: View {
    var hasAnswer: Bool
    var answerShown: Bool
    var isDemo: Bool
    var isSession: Bool
    var canEnd: Bool
    var canResume: Bool
    var onShowAnswer: () -> Void
    var onDetails: () -> Void
    var onQuestions: () -> Void
    var onEnd: () -> Void
    var onResume: () -> Void

    var body: some View {
        Section {
            if hasAnswer, !answerShown {
                Button("Show Answer", systemImage: "text.below.photo", action: onShowAnswer)
            }
            if isSession {
                Button("Questions", systemImage: "list.bullet", action: onQuestions)
            }
            if hasAnswer {
                Button("Answer Details", systemImage: "list.bullet.rectangle", action: onDetails)
            }
        } header: {
            if isDemo { Text("Demo answers: no access token set") }
        }
        if canEnd || canResume {
            Section {
                if canEnd { Button("End Session", systemImage: "stop.circle", action: onEnd) }
                if canResume { Button("Resume Session", systemImage: "play", action: onResume) }
            }
        }
    }
}

#Preview {
    Menu("More", systemImage: "ellipsis") {
        ViewerMenuItems(hasAnswer: true, answerShown: false, isDemo: true, isSession: true, canEnd: true, canResume: false,
                        onShowAnswer: {}, onDetails: {}, onQuestions: {}, onEnd: {}, onResume: {})
    }
    .themed()
}
