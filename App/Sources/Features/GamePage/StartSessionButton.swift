import SwiftUI

/// "▶ Start Session · 3 books", full width (S13). While the books are being joined it shows progress and can't be
/// tapped. With a session ongoing it asks first in an action sheet from the button ("End Tonight's Session?" → End
/// and Start New), since a game has one ongoing session.
struct StartSessionButton: View {
    var title: String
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
                    ProgressView().tint(theme.colors.onCover)
                } else {
                    Image(systemName: "play.fill")
                }
            }
            .fontWeight(.semibold)
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .controlSize(.large)
        .disabled(isOpening)
        .accessibilityValue(isOpening ? "Opening the rulebooks" : "")
        .accessibilityIdentifier("startSession")
        // Ending something: an action sheet from the button, not an alert (HIG), like "Delete Root…?".
        .confirmationDialog(confirmation?.title ?? "", isPresented: $confirming, titleVisibility: .visible) {
            Button("End and Start New", action: action)
                .accessibilityIdentifier("confirmStartSession")
        } message: {
            Text(confirmation?.message ?? "")
        }
    }
}

#Preview("States") {
    VStack(spacing: 16) {
        StartSessionButton(title: "Start Session · 3 books", isOpening: false, confirmation: nil) {}
        StartSessionButton(title: "Start Session · 3 books", isOpening: true, confirmation: nil) {}
        StartSessionButton(title: "Start Session", isOpening: false,
                           confirmation: ("End Tonight's Session?", "Its 6 questions move to Past Sessions.")) {}
    }
    .padding()
    .themed()
}
#Preview("AX5, dark") {
    StartSessionButton(title: "Start Session · 3 books", isOpening: false, confirmation: nil) {}
        .padding().themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
