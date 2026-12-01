import SwiftUI

/// The language Find Online searches in (#102), next to the query: the language's flag; a menu of languages. The
/// books in that language come first; the others are still listed, marked.
struct FindLanguageMenu: View {
    @Binding var language: String
    @Environment(\.theme) private var theme

    /// The usual languages, plus the current one if it's another (a device in Japanese).
    private var choices: [String] {
        LanguageDisplay.choices.contains(language) ? LanguageDisplay.choices : [language] + LanguageDisplay.choices
    }

    var body: some View {
        Menu {
            Picker("Rulebook Language", selection: $language) {
                ForEach(choices, id: \.self) { Text(LanguageDisplay.label($0)).tag($0) }
            }
        } label: {
            Text(LanguageDisplay.flag(language))
                .font(theme.font.field)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                .contentShape(.rect)
        }
        .accessibilityLabel("Rulebook Language")
        .accessibilityValue(LanguageDisplay.name(language))
        .accessibilityIdentifier("findLanguage")
    }
}

#Preview("French") {
    @Previewable @State var language = "fr"
    FindLanguageMenu(language: $language).padding().themed()
}
#Preview("AX5, dark") {
    @Previewable @State var language = "de"
    FindLanguageMenu(language: $language).padding().themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
