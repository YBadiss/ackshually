import SwiftUI

/// New Session's language (#102): a game with books in several languages is played in one of them, and the books
/// below are that language's. `.flags`: segments with each language's flag, next to the heading; `.menu`: "🇫🇷 French"
/// as a menu, under the heading, for when the flags don't fit. VoiceOver reads each language's name, never the flag.
struct SessionLanguagePicker: View {
    enum Style { case flags, menu }

    var languages: [String]
    var selection: String?
    var style: Style
    var onSelect: (String) -> Void
    @Environment(\.theme) private var theme
    @ScaledMetric(relativeTo: .body) private var flagSize = 17.0
    @Environment(\.displayScale) private var displayScale

    private var binding: Binding<String> {
        Binding(get: { selection ?? languages.first ?? "" }, set: onSelect)
    }

    var body: some View {
        Group {
            switch style {
            case .flags:
                // VoiceOver reads a text segment's title ("🇫🇷"); an image segment's label is the language's name.
                picker { Image(uiImage: Self.flag($0, size: flagSize, scale: displayScale)) }
                    .pickerStyle(.segmented)
                    .fixedSize()
            case .menu:
                picker { Text(LanguageDisplay.label($0)) }.pickerStyle(.menu).font(theme.font.row)
            }
        }
        .accessibilityIdentifier("sessionLanguage")
    }

    /// The flag drawn as an image whose accessibility label is the language's name.
    private static func flag(_ code: String, size: CGFloat, scale: CGFloat) -> UIImage {
        let text = NSAttributedString(string: LanguageDisplay.flag(code), attributes: [.font: UIFont.systemFont(ofSize: size)])
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        let image = UIGraphicsImageRenderer(size: text.size(), format: format).image { _ in text.draw(at: .zero) }
            .withRenderingMode(.alwaysOriginal)
        image.accessibilityLabel = LanguageDisplay.name(code)
        return image
    }

    private func picker(_ label: @escaping (String) -> some View) -> some View {
        Picker("Language", selection: binding) {
            ForEach(languages, id: \.self) { label($0).tag($0) }
        }
    }
}

#Preview("Flags") {
    SessionLanguagePicker(languages: ["en", "fr"], selection: "fr", style: .flags) { _ in }.padding().themed()
}
#Preview("Menu, AX5") {
    SessionLanguagePicker(languages: ["en", "fr", "de", "es"], selection: "de", style: .menu) { _ in }
        .padding().themed().dynamicTypeSize(.accessibility5)
}
#Preview("Flags, dark", traits: .fixedLayout(width: 320, height: 200)) {
    SessionLanguagePicker(languages: ["en", "fr", "de"], selection: "en", style: .flags) { _ in }
        .padding().themed().preferredColorScheme(.dark)
}
