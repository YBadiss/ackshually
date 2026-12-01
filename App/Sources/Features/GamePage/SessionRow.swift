import SwiftUI

/// A session as a navigation row (S12, S13): the language's flag (#102), the day ("Tonight") and what was played
/// ("Riverfolk · 6 questions"), with the system's disclosure chevron. A tap opens it; while its books are being
/// joined, progress replaces the chevron.
struct SessionRow: View {
    var day: String
    var detail: String
    /// The session's language; nil: no flag.
    var language: String? = nil
    var isOpening = false
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            HStack(spacing: theme.spacing.l) {
                VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                    HStack(spacing: theme.spacing.xs) {
                        if let language { LanguageFlag(code: language) }
                        Text(day).foregroundStyle(theme.colors.label)
                    }
                    .font(theme.font.gameTitle)
                    Text(detail)
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if isOpening {
                    ProgressView().accessibilityLabel("Opening the rulebooks")
                } else {
                    Image(systemName: "chevron.forward")
                        .font(theme.font.footnote.weight(.semibold))
                        .foregroundStyle(theme.colors.tertiaryLabel)
                        .accessibilityHidden(true)
                }
            }
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .disabled(isOpening)
    }
}

#Preview("States") {
    List {
        SessionRow(day: "Tonight", detail: "Riverfolk, Underworld · 6 questions", language: "fr") {}
        SessionRow(day: "Tonight", detail: "Riverfolk · 1 question", isOpening: true) {}
        SessionRow(day: "Saturday", detail: "No questions yet") {}
        SessionRow(day: "Friday", detail: "Riverfolk · 3 questions", language: "en") {}
    }
    .themed()
}
#Preview("AX5, dark") {
    List { SessionRow(day: "Yesterday", detail: "Riverfolk, Underworld, Marauder · 12 questions") {} }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
