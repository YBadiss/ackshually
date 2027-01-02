import SwiftUI

/// The same three buttons on every screen of a game: its rulebook (again to come back), the questions asked before, and
/// its settings. A file outside the library has only the rulebook.
struct GameToolbar: ToolbarContent {
    var isOnRulebook: Bool
    var isInLibrary: Bool
    var presentation: ViewerPresentation
    var onRulebook: () -> Void

    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            Button(isOnRulebook ? "Close the Rulebook" : "Rulebook", systemImage: isOnRulebook ? "book.fill" : "book", action: onRulebook)
                .accessibilityIdentifier("rulebook")
            if isInLibrary {
                Button("Your Questions", systemImage: "clock") { presentation.questions = true }
                    .accessibilityIdentifier("questions")
                Button("Game Settings", systemImage: "slider.horizontal.3") { presentation.gameSettings = true }
                    .accessibilityIdentifier("gameSettings")
            }
        }
    }
}

#Preview {
    NavigationStack {
        Color.clear.gameHeading(GameHeading(title: "Power Plant Rush", playing: "With Solar Expansion"))
            .toolbar { GameToolbar(isOnRulebook: false, isInLibrary: true, presentation: ViewerPresentation()) {} }
    }
    .themed()
}
