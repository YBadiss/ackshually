import SwiftUI

/// The words on the Game Night screen: an invitation, what it hears, the question it heard, or what went wrong. Never the
/// answer (Show Me does that).
struct GameNightLines: View {
    var content: GameNightContent
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(spacing: theme.spacing.m) {
            headline.font(theme.font.gameNight)
            if let note = content.note, !content.isListening {
                Text(note).font(theme.font.gameNightNote).opacity(0.85)
                    .accessibilityIdentifier("gameNightNote")
            }
        }
        .multilineTextAlignment(.center)
        // A long question keeps its size as long as it can, then shrinks rather than push the button away.
        .minimumScaleFactor(0.5)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("gameNightLines")
    }

    @ViewBuilder private var headline: some View {
        if case .failed(let message) = content.state {
            Text(message)
        } else if content.isListening, content.question.isEmpty {
            Text("Listening…")
        } else if content.photoWaits {
            Text("Got it. Now hold and ask.", comment: "Game Night: a photo was added; now hold the button and ask about it")
        } else if content.question.isEmpty {
            Text("What's the debate?", comment: "Game Night, before the first question")
        } else {
            Text("“\(content.question)”", comment: "Game Night: the question it heard, in quotes")
        }
    }
}

#Preview {
    VStack(spacing: 40) {
        ForEach(GameNightFixtures.all, id: \.self) { GameNightLines(content: GameNightFixtures.content($0)) }
    }
    .padding().themed()
}
