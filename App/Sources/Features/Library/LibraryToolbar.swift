import SwiftUI

/// My Games' toolbar: Settings and ＋ Add Rulebooks, a menu: Search the Web, Paste a Link, Choose Files, Scan Pages (#56). No Select (#70): a game
/// is deleted by swipe or its long-press menu.
struct LibraryToolbar: ToolbarContent {
    var onSearchWeb: () -> Void
    var onPasteLink: () -> Void
    var onAdd: () -> Void
    /// nil: no document camera on this device.
    var onScan: (() -> Void)? = nil
    var onSettings: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Button("Settings", systemImage: "gearshape", action: onSettings)
                .accessibilityIdentifier("settings")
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
