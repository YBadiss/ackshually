import SwiftUI

/// The little rulebook the meeple holds, drawn over its picture: every loop a page turns. Same drawing and numbers as the
/// web's (`meeple.tsx`), in the picture's own 512-point square.
struct MeepleBook: View {
    /// Seconds since anything.
    var time: TimeInterval
    var turns: Bool
    @Environment(\.theme) private var theme

    private static let side = 512.0
    /// The spine.
    private static let spine = CGPoint(x: 256, y: 338)
    private static let loop: TimeInterval = 1.3
    /// The page turns in the first part of the loop, then rests.
    private static let turning = 0.58

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width, size.height) / Self.side
            context.translateBy(x: (size.width - Self.side * scale) / 2, y: size.height - Self.side * scale)
            context.scaleBy(x: scale, y: scale)
            draw(Self.cover, fill: theme.colors.bookCover, in: context)
            page(CGAffineTransform(a: -1, b: 0, c: 0, d: 1, tx: Self.side, ty: 0), in: context)
            page(.identity, in: context)
            if turns { page(leaf, in: context) }
            context.stroke(Path { $0.move(to: Self.spine); $0.addLine(to: CGPoint(x: 256, y: 486)) }, with: .color(theme.colors.bookInk), style: Self.ink)
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }

    /// The page on its way from right to left, as if seen from above the table.
    private var leaf: CGAffineTransform {
        let t = min(time.truncatingRemainder(dividingBy: Self.loop) / Self.loop / Self.turning, 1)
        let angle = t * t * (3 - 2 * t) * .pi
        return CGAffineTransform(translationX: -Self.spine.x, y: -Self.spine.y)
            .concatenating(CGAffineTransform(a: cos(angle), b: -0.5 * sin(angle), c: 0, d: 1, tx: 0, ty: 0))
            .concatenating(CGAffineTransform(translationX: Self.spine.x, y: Self.spine.y))
    }

    private func page(_ placed: CGAffineTransform, in context: GraphicsContext) {
        draw(Self.paper.applying(placed), fill: theme.colors.bookPaper, in: context)
        context.stroke(Self.lines.applying(placed), with: .color(theme.colors.bookInk.opacity(0.35)),
                       style: StrokeStyle(lineWidth: 9, lineCap: .round, lineJoin: .round))
    }

    private func draw(_ path: Path, fill: Color, in context: GraphicsContext) {
        context.fill(path, with: .color(fill))
        context.stroke(path, with: .color(theme.colors.bookInk), style: Self.ink)
    }

    private static let ink = StrokeStyle(lineWidth: 13, lineCap: .round, lineJoin: .round)

    private static let cover = Path {
        $0.addLines([CGPoint(x: 66, y: 326), CGPoint(x: 446, y: 326), CGPoint(x: 460, y: 494), CGPoint(x: 52, y: 494)])
        $0.closeSubpath()
    }

    private static let paper = Path {
        $0.move(to: spine)
        $0.addCurve(to: CGPoint(x: 422, y: 316), control1: CGPoint(x: 300, y: 312), control2: CGPoint(x: 370, y: 308))
        $0.addLine(to: CGPoint(x: 434, y: 470))
        $0.addCurve(to: CGPoint(x: 256, y: 486), control1: CGPoint(x: 376, y: 462), control2: CGPoint(x: 304, y: 466))
        $0.closeSubpath()
    }

    private static let lines = Path {
        $0.move(to: CGPoint(x: 290, y: 362))
        $0.addCurve(to: CGPoint(x: 394, y: 349), control1: CGPoint(x: 324, y: 350), control2: CGPoint(x: 360, y: 347))
        $0.move(to: CGPoint(x: 291, y: 394))
        $0.addCurve(to: CGPoint(x: 398, y: 382), control1: CGPoint(x: 326, y: 383), control2: CGPoint(x: 364, y: 380))
        $0.move(to: CGPoint(x: 292, y: 426))
        $0.addCurve(to: CGPoint(x: 364, y: 415), control1: CGPoint(x: 318, y: 418), control2: CGPoint(x: 340, y: 415))
    }
}

#Preview { HStack { MeepleBook(time: 0, turns: false); MeepleBook(time: 0.35, turns: true) }.padding().themed() }
