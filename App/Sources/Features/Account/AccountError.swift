import SwiftUI

/// What went wrong, under the buttons.
struct AccountError: View {
    var text: String?
    @Environment(\.theme) private var theme

    var body: some View {
        if let text {
            Label(text, systemImage: "exclamationmark.triangle")
                .foregroundStyle(theme.colors.destructive)
                .accessibilityIdentifier("accountError")
        }
    }
}

#Preview { Form { Section {} footer: { AccountError(text: "Couldn't reach the server.") } }.themed() }
