import SwiftUI

/// My Games with no games (first launch, or everything deleted): add a rulebook PDF, look for it on the web, or try
/// the sample.
struct EmptyLibraryView: View {
    var error: String?
    var onAdd: () -> Void
    var onSearchWeb: () -> Void
    var onSample: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ContentUnavailableView {
            Label("No Games Yet", systemImage: "book.pages")
        } description: {
            VStack(spacing: theme.spacing.s) {
                Text("Add your game's rulebook PDF, then ask. Well, according to p.14…")
                Text("No PDF yet? Search the web, open the PDF, then tap Share → Add to My Games.")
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
            Button("Try the Sample", action: onSample)
                .accessibilityIdentifier("trySample")
        }
    }
}

#Preview { EmptyLibraryView(onAdd: {}, onSearchWeb: {}, onSample: {}).themed().themeBackground(\.groupedBackground) }
#Preview("Error, AX5") {
    EmptyLibraryView(error: "Couldn't open notes.txt as a PDF.", onAdd: {}, onSearchWeb: {}, onSample: {})
        .themed()
        .dynamicTypeSize(.accessibility5)
}
#Preview("Dark") { EmptyLibraryView(onAdd: {}, onSearchWeb: {}, onSample: {}).themed().preferredColorScheme(.dark) }
#Preview("French, iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    EmptyLibraryView(onAdd: {}, onSearchWeb: {}, onSample: {}).themed().previewInFrench()
}
