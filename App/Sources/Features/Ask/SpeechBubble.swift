import SwiftUI

/// What the meeple says, in a light bubble whose tail points at it (below, or beside it in landscape). The same in both
/// appearances: the screen behind it is always dark.
struct SpeechBubble<Content: View>: View {
    var tail = Edge.bottom
    @ViewBuilder var content: Content
    @Environment(\.theme) private var theme

    var body: some View {
        content
            .padding(theme.spacing.xl)
            .background(theme.colors.sheet, in: .rect(cornerRadius: theme.radius.group))
            .overlay(alignment: tail == .bottom ? .bottom : .trailing) {
                BubbleTail(edge: tail).fill(theme.colors.sheet)
                    .frame(width: theme.spacing.xxl, height: theme.spacing.xxl)
                    .alignmentGuide(.bottom) { $0[VerticalAlignment.center] }
                    .alignmentGuide(.trailing) { $0[HorizontalAlignment.center] }
                    .accessibilityHidden(true)
            }
            .environment(\.colorScheme, .light)
    }
}

/// The half of its square outside the bubble is a point.
private struct BubbleTail: Shape {
    var edge: Edge

    func path(in r: CGRect) -> Path {
        Path { p in
            if edge == .bottom {
                p.addLines([CGPoint(x: r.minX, y: r.midY - 1), CGPoint(x: r.maxX, y: r.midY - 1), CGPoint(x: r.midX, y: r.maxY)])
            } else {
                p.addLines([CGPoint(x: r.midX - 1, y: r.minY), CGPoint(x: r.midX - 1, y: r.maxY), CGPoint(x: r.maxX, y: r.midY)])
            }
            p.closeSubpath()
        }
    }
}

#Preview {
    VStack(spacing: 40) {
        SpeechBubble { Text(verbatim: "What are we arguing about?") }
        SpeechBubble(tail: .trailing) { Text(verbatim: "What are we arguing about?") }
    }
    .padding(40).background(.brown).themed()
}
