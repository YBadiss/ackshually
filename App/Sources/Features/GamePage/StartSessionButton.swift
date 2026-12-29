import SwiftUI

/// "▶ Let's Play · 3 books", or "🎙 Game Night" under it, full width (S13). While the books are being joined it shows progress and can't be
/// tapped. With a session ongoing it asks first in an action sheet from the button ("End Tonight's Session?" → End
/// and Start New), since a game has one ongoing session.
struct StartSessionButton: View {
    var title: String
    var symbol = "play.fill"
    /// Let's Play; Game Night is the quieter one.
    var isMain = true
    var identifier = "startSession"
    var isOpening: Bool
    /// The action sheet's title and message when starting ends the ongoing session (nil: starts at once).
    var confirmation: (title: String, message: String)?
    var action: () -> Void
    @Environment(\.theme) private var theme
    @State private var confirming = false

    var body: some View {
        Button {
            if confirmation != nil { confirming = true } else { action() }
        } label: {
            Label {
                Text(title)
            } icon: {
                if isOpening {
                    ProgressView().tint(isMain ? theme.colors.onCover : theme.colors.tint)
                } else {
                    Image(systemName: symbol)
                }
            }
            .fontWeight(.semibold)
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(prominent: isMain)
        .controlSize(.large)
        .disabled(isOpening)
        .accessibilityValue(isOpening ? "Opening the rulebooks" : "")
        .accessibilityIdentifier(identifier)
        // Ending something: an action sheet from the button, not an alert (HIG), like "Delete Root…?".
        .confirmationDialog(confirmation?.title ?? "", isPresented: $confirming, titleVisibility: .visible) {
            Button("End and Start New", action: action)
                .accessibilityIdentifier("confirmStartSession")
        } message: {
            Text(confirmation?.message ?? "")
        }
    }
}

private extension View {
    @ViewBuilder func buttonStyle(prominent: Bool) -> some View {
        if prominent { buttonStyle(.borderedProminent) } else { buttonStyle(.bordered) }
    }
}

#Preview("States") {
    VStack(spacing: 16) {
        StartSessionButton(title: "Let's Play · 3 books", isOpening: false, confirmation: nil) {}
        StartSessionButton(title: "Let's Play · 3 books", isOpening: true, confirmation: nil) {}
        StartSessionButton(title: "Game Night", symbol: "mic.fill", isMain: false, isOpening: false, confirmation: nil) {}
        StartSessionButton(title: "Let's Play", isOpening: false,
                           confirmation: ("End Tonight's Session?", "The current one ends. Its 6 questions stay in Past Sessions.")) {}
    }
    .padding()
    .themed()
}
#Preview("AX5, dark") {
    StartSessionButton(title: "Let's Play · 3 books", isOpening: false, confirmation: nil) {}
        .padding().themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
