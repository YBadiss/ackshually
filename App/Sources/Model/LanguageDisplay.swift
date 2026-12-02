import Foundation
import AckshuallyCore

/// How a book's or a session's language shows (#102): a flag (the language's usual region: 🇫🇷 for French, 🇺🇸 for
/// English), else the code ("EU"); and its name for VoiceOver and menus ("French"). The app's UI isn't localised yet:
/// names are in English.
enum LanguageDisplay {
    /// The languages offered when the user sets one by hand (the server's detection knows these), in this order.
    static let choices = ["en", "fr", "de", "es", "it", "nl", "pt", "pl"]

    /// "🇫🇷"; a language without a usual region: its code ("EU"); a book in several languages: 🌐.
    static func flag(_ code: String) -> String {
        if code == BookLanguage.multi { return "🌐" }
        guard let region = Locale.Language(identifier: code).maximalIdentifier.split(separator: "-").last,
              region.count == 2, region.allSatisfy(\.isLetter) else { return code.uppercased() }
        return String(String.UnicodeScalarView(region.uppercased().unicodeScalars.compactMap { UnicodeScalar(0x1F1A5 + $0.value) }))
    }

    /// "French"; a book in several languages: "Several languages".
    static func name(_ code: String) -> String {
        if code == BookLanguage.multi { return "Several languages" }
        return Locale(identifier: "en").localizedString(forLanguageCode: code) ?? code.uppercased()
    }

    /// "🇫🇷 French".
    static func label(_ code: String) -> String { "\(flag(code)) \(name(code))" }

    /// The device's languages as ISO 639-1 codes, most preferred first: what Find Online searches in and what a
    /// game with several languages starts a session in.
    /// The language the app is shown in (#102: English or French, the String Catalog's): answers are written in it.
    static func app(_ localizations: [String] = Bundle.main.preferredLocalizations) -> String {
        localizations.first.flatMap { Locale.Language(identifier: $0).languageCode?.identifier } ?? "en"
    }

    static func device(_ preferred: [String] = Locale.preferredLanguages) -> [String] {
        var out: [String] = []
        for id in preferred {
            guard let code = Locale.Language(identifier: id).languageCode?.identifier, !out.contains(code) else { continue }
            out.append(code)
        }
        return out.isEmpty ? ["en"] : out
    }
}
