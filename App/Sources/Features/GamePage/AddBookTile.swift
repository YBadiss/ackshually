import SwiftUI

/// The last tile of the New Session row (S13): a dashed page with ＋, "Add". Opens Add Rulebooks (S14) with this game
/// suggested.
struct AddBookTile: View {
    var onSearchWeb: () -> Void
    var onPasteLink: () -> Void
    var onChooseFiles: () -> Void
    /// nil without a document camera.
    var onScan: (() -> Void)? = nil
    @Environment(\.theme) private var theme

    var body: some View {
        // ＋ is a menu (#56): Search the Web (this game's name pre-filled), Paste a Link, Choose Files, Scan Pages.
        Menu {
            AddRulebooksMenuItems(onSearchWeb: onSearchWeb, onPasteLink: onPasteLink, onChooseFiles: onChooseFiles, onScan: onScan)
        } label: {
            VStack(spacing: theme.spacing.s) {
                RoundedRectangle(cornerRadius: theme.radius.largeCover)
                    .strokeBorder(theme.colors.tint, style: StrokeStyle(lineWidth: 1.5, dash: [5]))
                    .aspectRatio(GameCover.pageAspect, contentMode: .fit)
                    .overlay { Image(systemName: "plus").font(.title) }
                Text("Add").font(theme.font.tileTitle)
            }
            .foregroundStyle(theme.colors.tint)
            .contentShape(.rect)
        }
        .menuStyle(.button)
        .buttonStyle(.plain)
        .accessibilityLabel("Add Rulebooks")
        .accessibilityIdentifier("addBook")
    }
}

#Preview {
    AddBookTile(onSearchWeb: {}, onPasteLink: {}, onChooseFiles: {}, onScan: {}).frame(width: 112).padding().themed()
}
#Preview("AX5, dark") {
    AddBookTile(onSearchWeb: {}, onPasteLink: {}, onChooseFiles: {}).frame(width: 170).padding().themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
