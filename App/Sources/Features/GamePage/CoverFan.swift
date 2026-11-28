import SwiftUI

/// Lays covers out like papers dropped on a table (the hero's pile, S13): spread across the middle, the outer ones a
/// little lower, the last one on top. Each cover is `idealCoverWidth` wide at most, and at most `maxFraction` of the
/// width offered, so the pile shrinks with the window instead of overflowing it. Rotation is the caller's
/// (`CoverPile`): it doesn't change the layout.
struct CoverFan: Layout {
    var idealCoverWidth: CGFloat
    var maxFraction: CGFloat
    /// How far apart the outermost covers' centres are, in cover widths.
    var spread: CGFloat = 0.74
    /// How much lower the outermost covers sit, in cover widths.
    var drop: CGFloat = 0.12

    private func coverWidth(for width: CGFloat?) -> CGFloat {
        guard let width, width.isFinite else { return idealCoverWidth }
        return min(idealCoverWidth, width * maxFraction)
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let w = coverWidth(for: proposal.width)
        let height = w / GameCover.pageAspect + w * (drop + 0.2)
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? w * (1 + spread + 0.3)
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let w = coverWidth(for: bounds.width)
        let size = ProposedViewSize(width: w, height: w / GameCover.pageAspect)
        for (i, view) in subviews.enumerated() {
            let t = Self.position(i, of: subviews.count)
            view.place(at: CGPoint(x: bounds.midX + t * spread * w, y: bounds.midY + abs(t) * drop * w),
                       anchor: .center, proposal: size)
        }
    }

    /// From -0.5 (leftmost) to 0.5 (rightmost); 0 for a single cover.
    static func position(_ i: Int, of n: Int) -> CGFloat {
        n > 1 ? CGFloat(i) / CGFloat(n - 1) - 0.5 : 0
    }
}
