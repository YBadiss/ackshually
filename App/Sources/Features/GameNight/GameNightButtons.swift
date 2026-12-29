import SwiftUI

/// Under the big button once there is an answer: Say It Again and Show Me; after a failure, Try Again. Side by side when
/// they fit.
struct GameNightButtons: View {
    var state: GameNightContent.State
    var onSayAgain: () -> Void
    var onShowMe: () -> Void
    var onRetry: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: theme.spacing.l) { buttons }
            VStack(spacing: theme.spacing.m) { buttons }
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.capsule)
        .controlSize(.large)
        .tint(theme.colors.onCover)
        .lineLimit(1)
    }

    @ViewBuilder private var buttons: some View {
        switch state {
        case .speaking, .answered:
            Button("Say It Again", systemImage: "arrow.counterclockwise", action: onSayAgain)
                .accessibilityIdentifier("sayAgain")
            Button("Show Me", systemImage: "book", action: onShowMe)
                .accessibilityIdentifier("showMe")
        case .failed:
            Button("Try Again", systemImage: "arrow.counterclockwise", action: onRetry)
                .accessibilityIdentifier("gameNightRetry")
        case .ready, .listening, .checking:
            EmptyView()
        }
    }
}

#Preview {
    VStack(spacing: 20) {
        GameNightButtons(state: .answered, onSayAgain: {}, onShowMe: {}, onRetry: {})
        GameNightButtons(state: .failed(""), onSayAgain: {}, onShowMe: {}, onRetry: {})
    }
    .padding().background(.brown).themed()
}
