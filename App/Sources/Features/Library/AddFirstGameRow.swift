import SwiftUI

/// Under Chess in My Games (S1), until there is a game of their own: a dashed cover and "Add Your First Game", which opens
/// Add a Game (S14).
struct AddFirstGameRow: View {
    var onAdd: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// As `GameRow`.
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        Button(action: onAdd) {
            layout {
                RoundedRectangle(cornerRadius: theme.radius.cover)
                    .strokeBorder(theme.colors.tint, style: StrokeStyle(lineWidth: 1.5, dash: [4]))
                    .frame(width: theme.size.coverWidth, height: theme.size.coverWidth / GameCover.pageAspect)
                    .overlay { Image(systemName: "plus").font(theme.font.gameTitle).accessibilityHidden(true) }
                VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                    Text("Add Your First Game").font(theme.font.gameTitle)
                    Text("We'll find its rules")
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(theme.colors.tint)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(.vertical, theme.spacing.xs)
        .accessibilityIdentifier("addFirstGame")
    }
}

#Preview("Under Chess") { LibraryScreen(library: LibraryFixtures.newAccount(), voice: AskController()).themed() }
#Preview("Under Chess, dark") {
    LibraryScreen(library: LibraryFixtures.newAccount(), voice: AskController()).themed().preferredColorScheme(.dark)
}
#Preview("Under Chess, French, AX5") {
    LibraryScreen(library: LibraryFixtures.newAccount(), voice: AskController()).themed().dynamicTypeSize(.accessibility5).previewInFrench()
}
