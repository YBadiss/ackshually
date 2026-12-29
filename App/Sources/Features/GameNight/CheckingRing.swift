import SwiftUI

/// An arc running around Game Night's button while the answer comes (still with Reduce Motion).
struct CheckingRing: View {
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(paused: reduceMotion)) { context in
            Circle()
                .trim(from: 0, to: 0.3)
                .stroke(theme.colors.onCover, style: StrokeStyle(lineWidth: theme.spacing.xs, lineCap: .round))
                .rotationEffect(.degrees(context.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1.4) / 1.4 * 360))
        }
        .scaleEffect(1.1)
        .accessibilityHidden(true)
    }
}

#Preview { CheckingRing().padding(60).background(.brown).themed() }
