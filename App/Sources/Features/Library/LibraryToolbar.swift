import SwiftUI

/// My Games' toolbar: Settings (when the user has any) and ＋ Add Rulebooks, a menu: Find Online (#57), Choose Files, Scan Pages (#56). No Select (#70): a game
/// is deleted by swipe or its long-press menu, and Settings → Remove All Games clears everything.
struct LibraryToolbar: ToolbarContent {
    /// nil: no server route (Find Online disabled).
    var onFindOnline: (() -> Void)? = nil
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
                AddRulebooksMenuItems(onFindOnline: onFindOnline, onChooseFiles: onAdd, onScan: onScan)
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
            .toolbar { LibraryToolbar(onFindOnline: {}, onAdd: {}, onScan: {}, onSettings: {}) }
    }
    .themed()
}

#Preview("No settings") {
    NavigationStack {
        List {}
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { LibraryToolbar(onFindOnline: {}, onAdd: {}, onScan: {}, onSettings: nil) }
    }
    .themed()
}
