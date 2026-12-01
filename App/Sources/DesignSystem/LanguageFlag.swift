import SwiftUI

/// A language as a flag (#102): the session's language on its hero, rows and viewer. VoiceOver reads the language's
/// name ("French"), never "flag of France". `code`: ISO 639-1 or "multi".
struct LanguageFlag: View {
    var code: String

    var body: some View {
        Text(LanguageDisplay.flag(code))
            .accessibilityLabel(LanguageDisplay.name(code))
            .accessibilityIdentifier("languageFlag-\(code)")
    }
}

#Preview("Flags") {
    VStack(alignment: .leading, spacing: 12) {
        ForEach(LanguageDisplay.choices + ["multi", "eo"], id: \.self) { code in
            HStack { LanguageFlag(code: code); Text(LanguageDisplay.name(code)) }
        }
    }
    .padding()
    .themed()
}
#Preview("AX5") {
    HStack { LanguageFlag(code: "fr"); Text("Tonight") }.themed().dynamicTypeSize(.accessibility5)
}
