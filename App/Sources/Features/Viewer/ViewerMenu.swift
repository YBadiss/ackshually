import SwiftUI

/// The viewer's ⋯ menu: the system toolbar overflow menu (a plain menu on iOS 26), so its actions join the system's own
/// overflow instead of nesting a custom ellipsis menu inside it. Only this game's items live here: the answer
/// (Show Answer, Answer Details) and the session (Questions, End Session, S12); app-wide items (Settings, adding a
/// rulebook) are on My Games.
struct ViewerMenu: ToolbarContent {
    var hasAnswer: Bool
    var answerShown: Bool
    var isDemo: Bool
    /// Opened from a game's session (not a file): Questions.
    var isSession = false
    /// The session is ongoing: End Session.
    var canEnd = false
    /// A past session: Resume Session.
    var canResume = false
    var onShowAnswer: () -> Void
    var onDetails: () -> Void
    var onQuestions: () -> Void = {}
    var onEnd: () -> Void = {}
    var onResume: () -> Void = {}

    var body: some ToolbarContent {
        if hasAnswer || isSession {
            if #available(iOS 27, *) {
                ToolbarOverflowMenu { items }
            } else {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("More", systemImage: "ellipsis") { items }
                }
            }
        }
    }

    @ViewBuilder private var items: some View {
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

#Preview("Answer hidden, demo") {
    NavigationStack {
        Fixtures.pageBackdrop.navigationTitle(Text(verbatim: "Power plant rush")).navigationBarTitleDisplayMode(.inline)
            .toolbar { ViewerMenu(hasAnswer: true, answerShown: false, isDemo: true, onShowAnswer: {}, onDetails: {}) }
    }
    .themed()
}
#Preview("Session") {
    NavigationStack {
        Fixtures.pageBackdrop.navigationTitle(Text(verbatim: "Power plant rush")).navigationBarTitleDisplayMode(.inline)
            .toolbar { ViewerMenu(hasAnswer: true, answerShown: true, isDemo: false, isSession: true, canEnd: true, onShowAnswer: {}, onDetails: {}) }
    }
    .themed()
}
#Preview("No answer") {
    NavigationStack {
        Fixtures.pageBackdrop.navigationTitle(Text(verbatim: "Power plant rush"))
            .toolbar { ViewerMenu(hasAnswer: false, answerShown: false, isDemo: false, onShowAnswer: {}, onDetails: {}) }
    }
    .themed()
}
