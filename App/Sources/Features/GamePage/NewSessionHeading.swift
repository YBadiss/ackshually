import SwiftUI

/// "New Session" and, for a game with books in several languages, its language picker (#102): the flags on the
/// heading's line, right-aligned, so the picker takes no row of its own; on the line below as a menu when they don't
/// fit (large text, many languages).
struct NewSessionHeading: View {
    var languages: [String]
    var language: String?
    var onLanguage: (String) -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        if languages.count > 1 {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: theme.spacing.m) {
                    heading
                    SessionLanguagePicker(languages: languages, selection: language, style: .flags, onSelect: onLanguage)
                }
                VStack(alignment: .leading, spacing: theme.spacing.l) {
                    heading
                    SessionLanguagePicker(languages: languages, selection: language, style: .menu, onSelect: onLanguage)
                }
            }
        } else {
            heading
        }
    }

    private var heading: some View { PageHeading("New Session").accessibilityIdentifier("newSessionHeading") }
}

#Preview("Two languages") {
    NewSessionHeading(languages: ["en", "fr"], language: "fr") { _ in }.padding().themed()
}
#Preview("One language") {
    NewSessionHeading(languages: ["en"], language: nil) { _ in }.padding().themed()
}
#Preview("Four, AX5") {
    NewSessionHeading(languages: ["en", "fr", "de", "es"], language: "de") { _ in }
        .padding().themed().dynamicTypeSize(.accessibility5)
}
#Preview("Small iPhone, dark", traits: .fixedLayout(width: 320, height: 200)) {
    NewSessionHeading(languages: ["en", "fr", "de"], language: "en") { _ in }
        .padding().themed().preferredColorScheme(.dark)
}
