import SwiftUI

/// Page-control dots under the carousel (like `UIPageControl`): for VoiceOver one adjustable element, "Step 2 of 3",
/// where swiping up or down changes step (#36).
struct CardDots: View {
    var count: Int
    var index: Int
    /// VoiceOver's adjust: the card to show.
    var onSelect: (Int) -> Void = { _ in }
    @Environment(\.theme) private var theme

    var body: some View {
        // Setting up a game can take more steps than there is room for dots.
        ViewThatFits(in: .horizontal) {
            HStack(spacing: theme.spacing.s) {
                ForEach(0..<count, id: \.self) { i in
                    Circle()
                        .fill(i == index ? theme.colors.dotActive : theme.colors.dot)
                        .frame(width: theme.size.dot, height: theme.size.dot)
                }
            }
            Text(verbatim: "\(index + 1) / \(count)")
                .font(theme.font.footnote.monospacedDigit()).foregroundStyle(theme.colors.secondaryLabel)
        }
        .frame(maxWidth: .infinity)
        .animation(.snappy, value: index)
        .accessibilityElement()
        .accessibilityLabel("Steps")
        .accessibilityValue("Step \(index + 1) of \(count)")
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: if index + 1 < count { onSelect(index + 1) }
            case .decrement: if index > 0 { onSelect(index - 1) }
            @unknown default: break
            }
        }
        .accessibilityIdentifier("cardDots")
    }
}

#Preview {
    VStack(spacing: 12) {
        CardDots(count: 4, index: 0)
        CardDots(count: 4, index: 2)
        CardDots(count: 60, index: 2)
    }
    .padding()
    .themeBackground(\.sheet)
    .themed()
}
