import SwiftUI

/// Over a page with no answer up: why the last question wasn't heard.
struct AskNote: View {
    var text: String
    @Environment(\.theme) private var theme

    var body: some View {
        Text(text)
            .font(theme.font.footnote)
            .foregroundStyle(theme.colors.label)
            .padding(.horizontal, theme.spacing.l)
            .padding(.vertical, theme.spacing.m)
            .legibleGlass(in: .rect(cornerRadius: theme.radius.note))
            .accessibilityIdentifier("askNote")
    }
}

#Preview { AskNote(text: "Didn't catch that. Hold the button while you talk.").padding().background(Fixtures.pageBackdrop).themed() }
