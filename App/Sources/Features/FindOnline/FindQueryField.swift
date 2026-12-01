import SwiftUI

/// "Game and expansions…" (S15): what to search for, typed or dictated, and in which language (#102: the flag next to
/// the query, the device's language by default). Return searches; the microphone dictates (tap again to stop, which
/// searches).
struct FindQueryField: View {
    @Binding var text: String
    /// ISO 639-1; the books in this language come first.
    @Binding var language: String
    var isListening: Bool
    /// nil: no microphone button (no speech recognition here).
    var onDictate: (() -> Void)?
    var onSubmit: () -> Void
    @FocusState private var focused: Bool
    @Environment(\.theme) private var theme
    @ScaledMetric(relativeTo: .body) private var micSize: CGFloat = 22

    var body: some View {
        HStack(spacing: theme.spacing.m) {
            Image(systemName: "magnifyingglass")
                .foregroundStyle(theme.colors.secondaryLabel)
                .accessibilityHidden(true)
            TextField("Game and expansions…", text: $text)
                .font(theme.font.field)
                .submitLabel(.search)
                .autocorrectionDisabled()
                .focused($focused)
                .onSubmit(onSubmit)
                .accessibilityIdentifier("findQuery")
            FindLanguageMenu(language: $language)
            if let onDictate {
                Button(action: onDictate) {
                    Image(systemName: isListening ? "stop.circle.fill" : "mic")
                        .font(.system(size: micSize))
                        .symbolEffect(.pulse, isActive: isListening)
                        .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                        .contentShape(.rect)
                }
                .buttonStyle(.borderless)
                .foregroundStyle(isListening ? theme.colors.destructive : theme.colors.tint)
                .accessibilityLabel(isListening ? "Stop Dictation" : "Dictate")
                .accessibilityIdentifier("findDictate")
            }
        }
        .onAppear { if text.isEmpty { focused = true } }
    }
}

#Preview("Empty") {
    @Previewable @State var text = ""
    @Previewable @State var language = "fr"
    List { FindQueryField(text: $text, language: $language, isListening: false, onDictate: {}, onSubmit: {}) }.themed()
}
#Preview("Listening, AX5") {
    @Previewable @State var text = "Woodland Court with Rivers"
    @Previewable @State var language = "de"
    List { FindQueryField(text: $text, language: $language, isListening: true, onDictate: {}, onSubmit: {}) }
        .themed().dynamicTypeSize(.accessibility5)
}
#Preview("No microphone, dark") {
    @Previewable @State var text = "Woodland Court"
    @Previewable @State var language = "en"
    List { FindQueryField(text: $text, language: $language, isListening: false, onDictate: nil, onSubmit: {}) }
        .themed().preferredColorScheme(.dark)
}
