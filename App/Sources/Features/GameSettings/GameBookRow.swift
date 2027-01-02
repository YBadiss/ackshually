import SwiftUI
import AckshuallyCore

/// A game's rulebook: its first page, title, and what it is ("Core · 🇫🇷 French"). What can be done with it is in its ⋯
/// menu, and its long-press one.
struct GameBookRow<BookMenu: View>: View {
    var book: GameSettingsContent.Book
    var cover: UIImage?
    @ViewBuilder var menu: BookMenu
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Stacked at accessibility sizes so no word breaks (#27).
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    private var detail: String { ([book.role.displayName] + [book.language.map(LanguageDisplay.label)].compactMap(\.self)).joined(separator: " · ") }

    var body: some View {
        layout {
            GameCover(image: cover)
            VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                Text(book.title).font(theme.font.row).foregroundStyle(theme.colors.label)
                Text(detail).font(theme.font.gameDetail).foregroundStyle(theme.colors.secondaryLabel)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Menu { menu } label: {
                Label("More", systemImage: "ellipsis")
                    .labelStyle(.iconOnly)
                    .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                    .contentShape(.rect)
            }
                .accessibilityIdentifier("bookMenu-\(book.fileName)")
        }
        .contextMenu { menu }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("book-\(book.fileName)")
    }
}

#Preview {
    List { ForEach(GameFixtures.twoLanguages.books) { GameBookRow(book: $0, cover: GameFixtures.covers[$0.fileName]) { Button("Rename…") {} } } }.themed()
}
#Preview("AX5, dark") {
    List { GameBookRow(book: GameFixtures.withAddOns.books[1]) { Button("Rename…") {} } }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
