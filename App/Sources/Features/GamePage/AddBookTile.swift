import SwiftUI

/// The last tile of the New Session row (S13): a dashed page with ＋, "Add". Opens Add Rulebooks (S14) with this game
/// suggested.
struct AddBookTile: View {
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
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
        .buttonStyle(.plain)
        .accessibilityLabel("Add Rulebooks")
        .accessibilityIdentifier("addBook")
    }
}

#Preview {
    AddBookTile {}.frame(width: 112).padding().themed()
}
#Preview("AX5, dark") {
    AddBookTile {}.frame(width: 170).padding().themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
