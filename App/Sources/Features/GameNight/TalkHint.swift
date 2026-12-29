import SwiftUI

/// Under Game Night's button: what pressing it does now.
struct TalkHint: View {
    var state: GameNightContent.State
    @Environment(\.theme) private var theme

    var body: some View {
        text
            .font(theme.font.gameNightNote)
            .multilineTextAlignment(.center)
            .minimumScaleFactor(0.7)
            .opacity(0.85)
            // The button says it to VoiceOver.
            .accessibilityHidden(true)
    }

    private var text: Text {
        switch state {
        case .ready: Text("Hold to ask", comment: "Game Night, under the button")
        case .listening(tapToSend: false): Text("Let go when you're done", comment: "Game Night, under the button while it is held")
        case .listening(tapToSend: true): Text("Tap when you're done", comment: "Game Night, under the button after a tap started it")
        case .checking: Text("Checking the rulebook…")
        case .speaking: Text("Tap to hush me", comment: "Game Night, under the button while the app talks")
        case .answered, .failed: Text("Hold to ask the next one", comment: "Game Night, under the button once an answer was said")
        }
    }
}

#Preview {
    VStack(spacing: 20) { ForEach(GameNightFixtures.all, id: \.self) { TalkHint(state: GameNightFixtures.content($0).state) } }.padding().themed()
}
