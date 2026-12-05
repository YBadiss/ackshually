import SwiftUI

/// My Games' toolbar: Settings (when the user has any) and ＋ Add Rulebooks, a menu: Search the Web, Paste a Link, Choose Files, Scan Pages (#56). No Select (#70): a game
/// is deleted by swipe or its long-press menu, and Settings → Remove All Games clears everything.
struct LibraryToolbar: ToolbarContent {
    var onSearchWeb: () -> Void
    var onPasteLink: () -> Void
    var onAdd: () -> Void
    /// nil: no document camera on this device.
    var onScan: (() -> Void)? = nil
    /// nil: this user has no settings (no button, rather than an empty Settings screen).
    var onSettings: (() -> Void)?

    var body: some ToolbarContent {
        if let onSettings {
            ToolbarItem(placement: .topBarLeading) {
                Button("Settings", systemImage: "gearshape", action: onSettings)
                    .accessibilityIdentifier("settings")
            }
        }
        ToolbarItem(placement: .primaryAction) {
            Menu {
                AddRulebooksMenuItems(onSearchWeb: onSearchWeb, onPasteLink: onPasteLink, onChooseFiles: onAdd, onScan: onScan)
            } label: {
                Label("Add Rulebooks", systemImage: "plus")
            }
            .accessibilityIdentifier("addRulebook")
        }
    }
}

#Preview {
    NavigationStack {
        List {}
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { LibraryToolbar(onSearchWeb: {}, onPasteLink: {}, onAdd: {}, onScan: {}, onSettings: {}) }
    }
    .themed()
}

#Preview("No settings") {
    NavigationStack {
        List {}
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { LibraryToolbar(onSearchWeb: {}, onPasteLink: {}, onAdd: {}, onScan: {}, onSettings: nil) }
    }
    .themed()
}
