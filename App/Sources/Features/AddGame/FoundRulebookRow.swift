import SwiftUI
import AckshuallyCore

/// A rulebook found for a game: its first page, name, site and number of pages, and its language when it isn't the
/// player's.
struct FoundRulebookRow: View {
    var book: FoundRulebook
    var page: UIImage?
    var playerLanguage = LanguageDisplay.app()
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// As `GameRow`.
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        layout {
            GameCover(image: page)
            VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                Text(book.title)
                    .font(theme.font.gameTitle)
                    .foregroundStyle(theme.colors.label)
                Group {
                    Text("\(book.site) · \(book.pages) pages", comment: "Add a Game: where a rulebook was found and its page count")
                    if let language = book.language, language != playerLanguage { Text(LanguageDisplay.label(language)) }
                }
                .font(theme.font.gameDetail)
                .foregroundStyle(theme.colors.secondaryLabel)
            }
        }
        .padding(.vertical, theme.spacing.xs)
    }
}

#Preview {
    List(AddGameFixtures.found) { FoundRulebookRow(book: $0, page: AddGameFixtures.page) }.themed()
}
#Preview("French, AX5, dark") {
    List(AddGameFixtures.found) { FoundRulebookRow(book: $0, page: nil) }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark).previewInFrench()
}
