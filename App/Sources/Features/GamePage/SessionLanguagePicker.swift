import SwiftUI

/// New Session's language (#102), above the books: a game with books in several languages is played in one of them,
/// and the books below are that language's. Segments with each language's flag and name; a menu when they don't
/// fit (large text, many languages).
struct SessionLanguagePicker: View {
    var languages: [String]
    var selection: String?
    var onSelect: (String) -> Void
    @Environment(\.theme) private var theme

    private var binding: Binding<String> {
        Binding(get: { selection ?? languages.first ?? "" }, set: onSelect)
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            picker.pickerStyle(.segmented).fixedSize()
            HStack {
                Text("Language").foregroundStyle(theme.colors.label)
                Spacer(minLength: theme.spacing.m)
                picker.pickerStyle(.menu)
            }
            .font(theme.font.row)
        }
        .accessibilityIdentifier("sessionLanguage")
    }

    private var picker: some View {
        Picker("Language", selection: binding) {
            ForEach(languages, id: \.self) { code in
                Text(LanguageDisplay.label(code))
                    .accessibilityLabel(LanguageDisplay.name(code))
                    .tag(code)
            }
        }
    }
}

#Preview("Two languages") {
    SessionLanguagePicker(languages: ["en", "fr"], selection: "fr") { _ in }.padding().themed()
}
#Preview("Four, AX5") {
    SessionLanguagePicker(languages: ["en", "fr", "de", "es"], selection: "de") { _ in }
        .padding().themed().dynamicTypeSize(.accessibility5)
}
#Preview("Small iPhone, dark", traits: .fixedLayout(width: 320, height: 200)) {
    SessionLanguagePicker(languages: ["en", "fr", "de"], selection: "en") { _ in }
        .padding().themed().preferredColorScheme(.dark)
}
