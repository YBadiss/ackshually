import SwiftUI

/// Under Chess in My Games (S1), until there is a game of their own: a dashed cover and "Add Your First Game", with ＋'s
/// choices.
struct AddFirstGameRow: View {
    var onSearchWeb: () -> Void
    var onPasteLink: () -> Void
    var onChooseFiles: () -> Void
    /// nil without a document camera.
    var onScan: (() -> Void)? = nil
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// As `GameRow`.
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        Menu {
            AddRulebooksMenuItems(onSearchWeb: onSearchWeb, onPasteLink: onPasteLink, onChooseFiles: onChooseFiles, onScan: onScan)
        } label: {
            layout {
                RoundedRectangle(cornerRadius: theme.radius.cover)
                    .strokeBorder(theme.colors.tint, style: StrokeStyle(lineWidth: 1.5, dash: [4]))
                    .frame(width: theme.size.coverWidth, height: theme.size.coverWidth / GameCover.pageAspect)
                    .overlay { Image(systemName: "plus").font(theme.font.gameTitle).accessibilityHidden(true) }
                VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                    Text("Add Your First Game").font(theme.font.gameTitle)
                    Text("With the PDF of its rules")
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .foregroundStyle(theme.colors.tint)
            .contentShape(.rect)
        }
        .menuStyle(.button)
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
