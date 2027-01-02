import SwiftUI

/// Says the short answer out loud, or hushes it.
struct SayButton: View {
    var isTalking: Bool
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            Label(isTalking ? "Hush" : "Say It", systemImage: isTalking ? "speaker.slash" : "speaker.wave.2")
                .labelStyle(.iconOnly)
                .font(.title3)
                .foregroundStyle(theme.colors.tint)
                .contentTransition(.symbolEffect(.replace))
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                .contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityIdentifier("say")
    }
}

#Preview { HStack { SayButton(isTalking: false) {}; SayButton(isTalking: true) {} }.padding().themed() }
