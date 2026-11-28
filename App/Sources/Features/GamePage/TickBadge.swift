import SwiftUI

/// The circle on an add-on's cover (S13, New Session). Ticked: filled in the app tint (the Start Session colour)
/// with a white ring and a checkmark. Not ticked: a white circle with a dark outline. Both have a shadow, so they read
/// on any cover.
struct TickBadge: View {
    var isOn: Bool
    @Environment(\.theme) private var theme

    var body: some View {
        let d = theme.size.tick
        ZStack {
            if isOn {
                Circle().fill(theme.colors.onCover)
                Circle().fill(theme.colors.tint).padding(d * 0.09)
                Image(systemName: "checkmark")
                    .font(.system(size: d * 0.45, weight: .heavy))
                    .foregroundStyle(theme.colors.onCover)
            } else {
                Circle().fill(theme.colors.untickedFill)
                Circle().strokeBorder(theme.colors.untickedOutline, lineWidth: max(1, d * 0.055))
            }
        }
        .frame(width: d, height: d)
        .shadow(color: theme.colors.coverShadow, radius: theme.spacing.xs, y: 1)
        .accessibilityHidden(true)
    }
}

#Preview("On a cover") {
    HStack(spacing: 16) {
        TickBadge(isOn: true)
        TickBadge(isOn: false)
    }
    .padding(24)
    .background { Image(uiImage: GamePageFixtures.covers[GamePageFixtures.sampleID] ?? UIImage()).resizable() }
    .themed()
}
#Preview("AX5, dark") {
    HStack(spacing: 16) {
        TickBadge(isOn: true)
        TickBadge(isOn: false)
    }
    .padding(24)
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
