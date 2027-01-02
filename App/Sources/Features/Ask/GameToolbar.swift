import SwiftUI

/// A game's buttons, the same in both modes: the coloured one goes from Talk to Rules (a book) or back (a microphone), then
/// the questions asked before, and the game's settings. A file outside the library has only the first.
struct GameToolbar: ToolbarContent {
    var mode: GameMode
    var isInLibrary: Bool
    var presentation: ViewerPresentation
    var onSwitch: () -> Void
    @Environment(\.theme) private var theme

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Button(mode == .talk ? "Read the Rules" : "Talk", systemImage: mode == .talk ? "book" : "mic", action: onSwitch)
                .labelStyle(.iconOnly)
                .buttonStyle(.glassProminent)
                .tint(theme.colors.recordButton)
                .accessibilityIdentifier("switchMode")
        }
        if isInLibrary {
            ToolbarSpacer(.fixed, placement: .topBarTrailing)
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button("Your Questions", systemImage: "clock") { presentation.questions = true }
                    .accessibilityIdentifier("questions")
                Button("Game Settings", systemImage: "slider.horizontal.3") { presentation.gameSettings = true }
                    .accessibilityIdentifier("gameSettings")
            }
        }
    }
}

#Preview {
    @Previewable @State var mode = GameMode.talk
    NavigationStack {
        Color.clear.gameHeading(GameHeading(title: "Power Plant Rush", playing: "With Solar Expansion"))
            .toolbar { GameToolbar(mode: mode, isInLibrary: true, presentation: ViewerPresentation()) { mode = mode == .talk ? .rules : .talk } }
    }
    .themed()
}
