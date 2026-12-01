import SwiftUI

extension View {
    /// A preview in French (#102), for checking longer strings: the view's own text (Text, Button, Label…) follows
    /// this locale. Text a model builds with `String(localized:)` follows the language the preview process runs in,
    /// so it can stay English here; run the app in French for that (scheme › Options › App Language, or
    /// `-AppleLanguages "(fr)"`).
    func previewInFrench() -> some View {
        environment(\.locale, Locale(identifier: "fr_FR"))
    }
}
