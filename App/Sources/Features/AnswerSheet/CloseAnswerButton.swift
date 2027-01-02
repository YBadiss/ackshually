import SwiftUI

/// The answer's ✕ over a rulebook: the page is free again.
struct CloseAnswerButton: View {
    var action: () -> Void

    var body: some View {
        Button(role: .close, action: action) {
            Label("Close", systemImage: "xmark").labelStyle(.iconOnly)
        }
        .buttonStyle(.glass)
        .buttonBorderShape(.circle)
        .controlSize(.large)
        .accessibilityIdentifier("closeAnswer")
    }
}

#Preview { CloseAnswerButton {}.padding().themed() }
