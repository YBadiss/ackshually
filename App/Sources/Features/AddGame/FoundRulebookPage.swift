import SwiftUI
import AckshuallyCore

/// The first page of a rulebook found, to check it's the right one, and Add to My Games.
struct FoundRulebookPage: View {
    var book: FoundRulebook
    var page: UIImage?
    var isAdding: Bool
    var error: String?
    var onAdd: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ScrollView {
            VStack(spacing: theme.spacing.m) {
                if let page {
                    Image(uiImage: page)
                        .resizable()
                        .scaledToFit()
                        .clipShape(.rect(cornerRadius: theme.radius.largeCover))
                        .accessibilityLabel(Text("First page of \(book.title)", comment: "VoiceOver: the picture of a rulebook's first page"))
                        .accessibilityIdentifier("firstPage")
                } else {
                    ProgressView().padding(theme.spacing.xxl)
                }
                Text("Page 1 of \(book.pages) · \(book.site)", comment: "Add a Game: under the first page of a rulebook; its page count, then the site")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.secondaryLabel)
            }
            .frame(maxWidth: theme.layout.pageMaxWidth)
            .padding(.horizontal, theme.spacing.sheetMargin)
            .padding(.vertical, theme.spacing.m)
            .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: theme.spacing.m) {
                if let error {
                    Text(error)
                        .font(theme.font.footnote)
                        .foregroundStyle(theme.colors.warning)
                        .padding(theme.spacing.m)
                        .legibleGlass(in: .rect(cornerRadius: theme.radius.note))
                        .accessibilityIdentifier("addGameError")
                }
                Button(action: onAdd) {
                    HStack(spacing: theme.spacing.m) {
                        if isAdding { ProgressView() }
                        Text(isAdding ? "Reading the rules for you…" : "Add to My Games")
                    }
                    .frame(maxWidth: .infinity)
                }
                .buttonStyle(.glassProminent)
                .controlSize(.large)
                .disabled(isAdding)
                .accessibilityIdentifier("addFound")
            }
            .frame(maxWidth: theme.layout.pageMaxWidth)
            .padding(.horizontal, theme.spacing.sheetMargin)
            .padding(.bottom, theme.spacing.m)
        }
        .themeBackground(\.groupedBackground)
        .navigationTitle(book.title)
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(isAdding)
    }
}

#Preview("First page") {
    NavigationStack { FoundRulebookPage(book: AddGameFixtures.found[0], page: AddGameFixtures.page, isAdding: false, onAdd: {}) }.themed()
}
#Preview("Adding, dark") {
    NavigationStack { FoundRulebookPage(book: AddGameFixtures.found[0], page: AddGameFixtures.page, isAdding: true, onAdd: {}) }
        .themed().preferredColorScheme(.dark)
}
#Preview("Failed, French, AX5") {
    NavigationStack {
        FoundRulebookPage(book: AddGameFixtures.found[0], page: nil, isAdding: false, error: "The rulebook wasn't added.", onAdd: {})
    }
    .themed().dynamicTypeSize(.accessibility5).previewInFrench()
}
#Preview("Landscape", traits: .landscapeLeft) {
    NavigationStack { FoundRulebookPage(book: AddGameFixtures.found[0], page: AddGameFixtures.page, isAdding: false, onAdd: {}) }.themed()
}
