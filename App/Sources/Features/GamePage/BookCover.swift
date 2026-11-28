import SwiftUI

/// A rulebook's first page at the width it is given, cropped to a page's shape (every cover the same size, whatever
/// the PDF's own), with a soft shadow; a book symbol until it has rendered. The game page's pile and New Session row.
struct BookCover: View {
    var image: UIImage?
    @Environment(\.theme) private var theme

    var body: some View {
        Color.clear
            .aspectRatio(GameCover.pageAspect, contentMode: .fit)
            .overlay {
                if let image {
                    Image(uiImage: image).resizable().scaledToFill().transition(.opacity)
                } else {
                    ZStack {
                        theme.colors.card
                        Image(systemName: "book.closed")
                            .font(.title)
                            .foregroundStyle(theme.colors.tertiaryLabel)
                    }
                }
            }
            .clipShape(.rect(cornerRadius: theme.radius.largeCover))
            .shadow(color: theme.colors.coverShadow, radius: theme.spacing.m, y: theme.spacing.xs)
            .animation(.easeOut(duration: 0.2), value: image != nil)
            .accessibilityHidden(true)
    }
}

#Preview("States") {
    HStack(spacing: 16) {
        BookCover(image: nil)
        BookCover(image: GamePageFixtures.covers[GamePageFixtures.sampleID])
        BookCover(image: GamePageFixtures.covers["storms.pdf"])
    }
    .frame(maxWidth: 360)
    .padding()
    .themed()
}
#Preview("Dark") {
    HStack(spacing: 16) {
        BookCover(image: nil)
        BookCover(image: GamePageFixtures.covers["faq.pdf"])
    }
    .frame(maxWidth: 240)
    .padding()
    .themed()
    .preferredColorScheme(.dark)
}
