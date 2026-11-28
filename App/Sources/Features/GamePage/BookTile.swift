import SwiftUI

/// One rulebook in the New Session row (S13): its cover and title. Core books are always in play: full colour, no
/// tick, not tappable, "Core" on its own line under the title (so a long title never cuts it off). An add-on is a
/// button that ticks it: a filled circle when it is in play, an empty one and a faded cover when it isn't. The page
/// adds the long-press menu (Make Core / Add-on, Rename…, Remove).
struct BookTile: View {
    var book: GamePageContent.Book
    var cover: UIImage?
    var onToggle: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if book.role == .core {
            label.accessibilityValue("Always in play")
        } else {
            Button(action: onToggle) { label }
                .buttonStyle(.plain)
                .accessibilityAddTraits(book.inPlay ? .isSelected : [])
                .accessibilityValue(book.inPlay ? "Playing with" : "Not tonight")
                .accessibilityHint("Ticks or unticks this add-on for the next session")
        }
    }

    private var label: some View {
        VStack(spacing: theme.spacing.s) {
            BookCover(image: cover)
                .saturation(book.inPlay ? 1 : 0.15)
                .opacity(book.inPlay ? 1 : 0.5)
                .overlay(alignment: .topTrailing) {
                    if book.role == .addOn { TickBadge(isOn: book.inPlay).padding(theme.spacing.s) }
                }
            VStack(spacing: theme.spacing.xxs) {
                Text(book.title)
                    .font(theme.font.tileTitle)
                    .foregroundStyle(theme.colors.label)
                    // Three lines; at accessibility sizes all of it (the word wraps, never "Power Pl…").
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 3)
                if book.role == .core {
                    Text("Core")
                        .font(theme.font.tileDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
        }
        .contentShape(.rect)
        .animation(.snappy(duration: 0.2), value: book.inPlay)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("book-\(book.fileName)")
    }
}

#Preview("Core, ticked, unticked, long title") {
    HStack(alignment: .top, spacing: 14) {
        ForEach(GamePageFixtures.books) { b in
            BookTile(book: b, cover: GamePageFixtures.covers[b.fileName]) {}.frame(width: 112)
        }
    }
    .padding()
    .themed()
}
#Preview("AX5, dark") {
    ScrollView(.horizontal) {
        HStack(alignment: .top, spacing: 14) {
            ForEach(GamePageFixtures.books) { b in
                BookTile(book: b, cover: GamePageFixtures.covers[b.fileName]) {}.frame(width: 170)
            }
        }
        .padding()
    }
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
