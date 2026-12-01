import SwiftUI
import AckshuallyCore

/// "Language" in a book's menu (#102: the game page's covers, the S14 review's rows): a submenu to set the book's
/// language by hand when the server's detection is wrong or unknown. Shows the current one under its title.
struct BookLanguageMenu: View {
    /// ISO 639-1, "multi", or nil while unknown.
    var language: String?
    var onSelect: (String?) -> Void

    /// The usual languages, plus the book's own if it's another one.
    private var choices: [String] {
        let base = LanguageDisplay.choices
        guard let language, language != BookLanguage.multi, !base.contains(language) else { return base }
        return base + [language]
    }

    private var binding: Binding<String> {
        Binding(get: { language ?? "" }, set: { onSelect($0.isEmpty ? nil : $0) })
    }

    var body: some View {
        Menu {
            Picker("Language", selection: binding) {
                ForEach(choices, id: \.self) { Text(LanguageDisplay.label($0)).tag($0) }
                Text(LanguageDisplay.label(BookLanguage.multi)).tag(BookLanguage.multi)
                Text("Unknown").tag("")
            }
        } label: {
            Label("Language", systemImage: "globe")
            Text(language.map(LanguageDisplay.name) ?? String(localized: "Unknown"))
        }
        .accessibilityIdentifier("bookLanguage")
    }
}

#Preview("In a context menu") {
    Text(verbatim: "Long-press me")
        .padding()
        .contextMenu { BookLanguageMenu(language: "fr") { _ in } }
        .themed()
}
