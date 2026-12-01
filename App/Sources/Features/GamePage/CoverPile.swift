import SwiftUI

/// The ongoing session's books as a pile of covers (S13 hero): add-ons on top, at most four drawn, the rest a
/// "+N" tag on the top cover.
struct CoverPile: View {
    var covers: [UIImage?]
    var hiddenCount: Int
    @Environment(\.theme) private var theme
    /// The outermost covers lean this far.
    private static let maxTilt = 22.0

    var body: some View {
        CoverFan(idealCoverWidth: theme.size.pileCoverWidth, maxFraction: theme.layout.pileCoverFraction) {
            ForEach(covers.indices, id: \.self) { i in
                BookCover(image: covers[i])
                    .overlay(alignment: .bottomTrailing) {
                        if i == covers.count - 1, hiddenCount > 0 {
                            MoreBooksTag(count: hiddenCount).padding(theme.spacing.m)
                        }
                    }
                    .rotationEffect(.degrees(CoverFan.position(i, of: covers.count) * Self.maxTilt))
            }
        }
        // A container, so the "+N" tag keeps its own identifier and label.
        .accessibilityElement(children: .contain)
    }
}

/// "+3" on the pile's top cover: the session's books that aren't drawn.
struct MoreBooksTag: View {
    var count: Int
    @Environment(\.theme) private var theme

    var body: some View {
        Text(verbatim: "+\(count)")
            .font(theme.font.heroDetail.weight(.bold))
            .foregroundStyle(theme.colors.onCover)
            .padding(.horizontal, theme.spacing.m)
            .padding(.vertical, theme.spacing.xs)
            .background(theme.colors.coverTag, in: .capsule)
            .accessibilityLabel("\(count) more books")
            .accessibilityIdentifier("moreBooks")
    }
}

#Preview("1, 2, 4 and +3") {
    let c = GamePageFixtures.pileCovers
    ScrollView {
        VStack(spacing: 32) {
            CoverPile(covers: Array(c.prefix(1)), hiddenCount: 0)
            CoverPile(covers: Array(c.prefix(2)), hiddenCount: 0)
            CoverPile(covers: c, hiddenCount: 3)
        }
        .padding()
    }
    .background(.indigo)
    .themed()
}
#Preview("13 mini", traits: .fixedLayout(width: 375, height: 300)) {
    CoverPile(covers: GamePageFixtures.pileCovers, hiddenCount: 3).padding().themed()
}
