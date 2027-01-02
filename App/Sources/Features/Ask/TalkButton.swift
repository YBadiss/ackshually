import SwiftUI

/// The ask bar's round button, one place for everything a question needs: a microphone to hold, sending what was typed or
/// said, and stopping what's being checked or said. Pure: reports press, release and a touch the system took away.
struct TalkButton: View {
    enum Face: Equatable { case microphone, listening, send, stop }

    var face: Face
    /// An arc runs around it while the answer comes.
    var isChecking = false
    /// The voice heard, read where it is drawn: it changes many times a second.
    var level: () -> Float = { 0 }
    var press: () -> Void
    var release: () -> Void
    var cancel: () -> Void
    @Environment(\.theme) private var theme
    /// Back to false when the touch ends, or when the system takes it.
    @GestureState private var isPressed = false
    /// The press was reported, its end not yet.
    @State private var isDown = false

    var body: some View {
        Circle().fill(theme.colors.recordButton)
            .aspectRatio(1, contentMode: .fit)
            .overlay {
                Image(systemName: symbol)
                    .resizable().scaledToFit().fontWeight(.semibold)
                    .scaleEffect(0.4)
                    .foregroundStyle(theme.colors.onCover)
                    .contentTransition(.symbolEffect(.replace))
            }
            .background { if face == .listening { VoiceRings(level: level) } }
            .overlay { if isChecking { CheckingRing().transition(.opacity) } }
            .scaleEffect(isPressed ? 1.08 : 1)
            .animation(.snappy, value: isPressed)
            .contentShape(.circle)
            .gesture(
                DragGesture(minimumDistance: 0)
                    .updating($isPressed) { _, pressed, _ in pressed = true }
                    // From the gesture, not from `isPressed`: a quick tap ends before that has changed.
                    .onChanged { _ in
                        guard !isDown else { return }
                        isDown = true
                        press()
                    }
                    .onEnded { _ in
                        isDown = false
                        release()
                    }
            )
            .onChange(of: isPressed) { _, pressed in
                guard !pressed, isDown else { return }
                isDown = false
                cancel()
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

    private var symbol: String {
        switch face {
        case .microphone: "mic.fill"
        case .listening: "waveform"
        case .send: "arrow.up"
        case .stop: "stop.fill"
        }
    }

    private var label: LocalizedStringKey {
        switch face {
        case .microphone: "Ask out loud"
        case .listening: "Done, ask it"
        case .send: "Send"
        case .stop: "Stop"
        }
    }
}

#Preview {
    HStack(spacing: 40) {
        TalkButton(face: .microphone, press: {}, release: {}, cancel: {})
        TalkButton(face: .listening, level: { 0.8 }, press: {}, release: {}, cancel: {})
        TalkButton(face: .send, press: {}, release: {}, cancel: {})
        TalkButton(face: .stop, isChecking: true, press: {}, release: {}, cancel: {})
    }
    .padding(40).themed()
}
