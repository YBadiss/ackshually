import SwiftUI

/// My Games with no games (everything deleted, Chess too): name one, and we find its rules.
struct EmptyLibraryView: View {
    var error: String?
    var onAdd: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ContentUnavailableView {
            Label("No Games Yet", systemImage: "book.pages")
        } description: {
            VStack(spacing: theme.spacing.s) {
                Text("Name a game. We'll find its rules and read all of them, so you can quote them at your friends.")
                if let error {
                    Text(error).foregroundStyle(theme.colors.warning)
                }
            }
        } actions: {
            Button("Add a Game", action: onAdd)
                .buttonStyle(.glassProminent)
                .accessibilityIdentifier("emptyAddRulebook")
        }
    }
}

#Preview { EmptyLibraryView(onAdd: {}).themed().themeBackground(\.groupedBackground) }
#Preview("Error, AX5") {
    EmptyLibraryView(error: "Couldn't open notes.txt as a PDF.", onAdd: {})
        .themed()
        .dynamicTypeSize(.accessibility5)
}
#Preview("Dark") { EmptyLibraryView(onAdd: {}).themed().preferredColorScheme(.dark) }
#Preview("French, iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    EmptyLibraryView(onAdd: {}).themed().previewInFrench()
}
