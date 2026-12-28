import SwiftUI

/// My Games with no games (everything deleted, Chess too): add a rulebook PDF, or look for it on the web.
struct EmptyLibraryView: View {
    var error: String?
    var onAdd: () -> Void
    var onSearchWeb: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ContentUnavailableView {
            Label("No Games Yet", systemImage: "book.pages")
        } description: {
            VStack(spacing: theme.spacing.s) {
                Text("Hand over a rulebook. We'll read all of it, so you can quote it at your friends.")
                Text("No PDF? Find one on the web, then tap Share → Add to My Games.")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.secondaryLabel)
                if let error {
                    Text(error).foregroundStyle(theme.colors.warning)
                }
            }
        } actions: {
            Button("Add a Rulebook", action: onAdd)
                .buttonStyle(.glassProminent)
                .accessibilityIdentifier("emptyAddRulebook")
            Button("Search the Web", systemImage: "safari", action: onSearchWeb)
                .accessibilityIdentifier("emptySearchWeb")
        }
    }
}

#Preview { EmptyLibraryView(onAdd: {}, onSearchWeb: {}).themed().themeBackground(\.groupedBackground) }
#Preview("Error, AX5") {
    EmptyLibraryView(error: "Couldn't open notes.txt as a PDF.", onAdd: {}, onSearchWeb: {})
        .themed()
        .dynamicTypeSize(.accessibility5)
}
#Preview("Dark") { EmptyLibraryView(onAdd: {}, onSearchWeb: {}).themed().preferredColorScheme(.dark) }
#Preview("French, iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    EmptyLibraryView(onAdd: {}, onSearchWeb: {}).themed().previewInFrench()
}
