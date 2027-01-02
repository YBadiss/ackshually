import SwiftUI

/// Sends what was typed; grey until something is.
struct SendButton: View {
    var isEnabled: Bool
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            Label("Send", systemImage: "arrow.up")
                .labelStyle(.iconOnly)
                .font(.headline)
                .foregroundStyle(isEnabled ? theme.colors.onCover : theme.colors.secondaryLabel)
                .frame(width: theme.size.sendButton, height: theme.size.sendButton)
                .background(isEnabled ? theme.colors.recordButton : theme.colors.separator, in: .circle)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.askBar)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(!isEnabled)
        .accessibilityIdentifier("sendQuestion")
    }
}

#Preview { HStack { SendButton(isEnabled: true) {}; SendButton(isEnabled: false) {} }.padding().themed() }
