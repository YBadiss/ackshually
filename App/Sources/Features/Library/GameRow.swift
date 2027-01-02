import SwiftUI

/// One game in My Games: cover, name, how many rulebooks it has (when more than one), and when it was last
/// opened. VoiceOver reads it as one element: the list combines it.
struct GameRow: View {
    var title: String
    /// "7 rulebooks"; nil for a game with one.
    var books: String? = nil
    /// nil: a game that came with the account (Chess), not opened yet: "On the house".
    var lastOpened: Date?
    var cover: UIImage?
    /// Tapped, and its books aren't ready yet.
    var isOpening = false
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Cover beside the text; at accessibility sizes the cover goes above it, so the text gets the row's
    /// whole width instead of breaking words (#27).
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        HStack(spacing: theme.spacing.l) {
            details.frame(maxWidth: .infinity, alignment: .leading)
            if isOpening {
                ProgressView().accessibilityLabel("Opening the rulebooks")
            } else {
                Image(systemName: "chevron.forward")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.tertiary)
                    .dynamicTypeSize(...DynamicTypeSize.xxxLarge)  // the width is the words'
                    .accessibilityHidden(true)
            }
        }
        .padding(.vertical, theme.spacing.xs)
        .contentShape(.rect)
    }

    private var details: some View {
        layout {
            GameCover(image: cover)
            VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                Text(title)
                    .font(theme.font.gameTitle)
                    .foregroundStyle(theme.colors.label)
                    .accessibilityIdentifier("gameTitle")
                if let books {
                    Text(books)
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                        .accessibilityIdentifier("gameBooks")
                }
                (lastOpened.map { Text("Opened \($0, format: .relative(presentation: .named))") } ?? Text("On the house"))
                    .font(theme.font.gameDetail)
                    .foregroundStyle(theme.colors.secondaryLabel)
                    .accessibilityIdentifier("gameOpened")
            }
        }
    }
}

#Preview("States") {
    List {
        GameRow(title: "Power Plant Rush", lastOpened: .now.addingTimeInterval(-90), cover: LibraryFixtures.cover)
        GameRow(title: "Chess", books: "2 rulebooks", lastOpened: nil, cover: nil)
        GameRow(title: "Azul", lastOpened: .now.addingTimeInterval(-86_400 * 2), cover: nil, isOpening: true)
        GameRow(title: "Woodland Court", books: "7 rulebooks", lastOpened: .now.addingTimeInterval(-86_400 * 9), cover: nil)
        GameRow(title: "Root: The Law of Root, Learning to Play edition", lastOpened: .now.addingTimeInterval(-86_400 * 40), cover: nil)
    }
    .themed()
}
#Preview("AX5, in the list") {
    LibraryScreen(library: LibraryFixtures.model()).themed().dynamicTypeSize(.accessibility5)
}
#Preview("AX5") {
    List { GameRow(title: "Power Plant Rush", books: "2 rulebooks", lastOpened: .now.addingTimeInterval(-3600), cover: LibraryFixtures.cover) }
        .themed()
        .dynamicTypeSize(.accessibility5)
}
