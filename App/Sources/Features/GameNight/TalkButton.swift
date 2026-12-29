import SwiftUI

/// Game Night's big button. Your turn: a red disc with a microphone. Its turn: the meeple, who is thinking or talking.
/// Rings grow with the voice it hears; an arc runs around it while it checks. Pure: reports press, release and a touch the system took away.
struct TalkButton: View {
    var state: GameNightContent.State
    var level: Float
    var press: () -> Void
    var release: () -> Void
    var cancel: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Back to false when the touch ends, or when the system takes it.
    @GestureState private var isPressed = false
    @State private var ended = false

    private var isItsTurn: Bool { state == .checking || state == .speaking }
    private var isListening: Bool { if case .listening = state { true } else { false } }

    var body: some View {
        face
            .aspectRatio(1, contentMode: .fit)
            .background { rings }
            .scaleEffect(isPressed ? 0.96 : 1)
            .animation(.snappy, value: isPressed)
            .contentShape(.circle)
            .gesture(
                DragGesture(minimumDistance: 0)
                    .updating($isPressed) { _, pressed, _ in pressed = true }
                    .onEnded { _ in
                        ended = true
                        release()
                    }
            )
            .onChange(of: isPressed) { _, pressed in
                if pressed {
                    ended = false
                    press()
                } else if !ended {
                    cancel()
                }
            }
            .accessibilityElement()
            .accessibilityLabel(label)
            .accessibilityAddTraits(.isButton)
            // VoiceOver: a tap starts, another one asks.
            .accessibilityAction {
                press()
                release()
            }
            .accessibilityIdentifier("talk")
    }

    private var face: some View {
        ZStack {
            Circle().fill(theme.colors.recordButton)
            Image(systemName: isListening ? "waveform" : "mic.fill")
                .resizable().scaledToFit()
                // A fraction of the disc, whatever its size.
                .scaleEffect(0.36)
                .symbolEffect(.variableColor.iterative, isActive: isListening && !reduceMotion)
                .foregroundStyle(theme.colors.onCover)
            if isItsTurn {
                Image(.meeple).resizable().scaledToFit().clipShape(.circle)
                    .phaseAnimator([false, true]) { view, up in
                        view.rotationEffect(.degrees(state == .speaking && !reduceMotion ? (up ? 3 : -3) : 0))
                    } animation: { _ in .easeInOut(duration: 0.35) }
                    .transition(.opacity)
            }
        }
        .overlay { Circle().stroke(theme.colors.onCover.opacity(0.9), lineWidth: theme.spacing.xs) }
    }

    private var rings: some View {
        ZStack {
            if state == .checking { CheckingRing().transition(.opacity) }
            ForEach(1..<3) { i in
                Circle().fill(theme.colors.onCover.opacity(0.1))
                    .scaleEffect(isListening ? 1 + CGFloat(max(level, 0.15)) * 0.16 * CGFloat(i) : 1)
            }
        }
        .animation(.easeOut(duration: 0.12), value: level)
    }

    private var label: LocalizedStringKey {
        switch state {
        case .listening: "Done, ask it"
        case .checking: "Cancel"
        case .speaking: "Stop talking"
        case .ready, .answered, .failed: "Ask out loud"
        }
    }
}

#Preview {
    VStack(spacing: 40) {
        TalkButton(state: .ready, level: 0, press: {}, release: {}, cancel: {})
        TalkButton(state: .listening(tapToSend: false), level: 0.8, press: {}, release: {}, cancel: {})
        TalkButton(state: .speaking, level: 0, press: {}, release: {}, cancel: {})
    }
    .padding(40).background(.brown).themed()
}
