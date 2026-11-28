import SwiftUI

/// My Games' toolbar: Settings and ＋ Add Rulebooks, a menu: Choose Files, Scan Pages (#56). No Select (#70): a game
/// is deleted by swipe or its long-press menu, and Settings → Remove All Games clears everything.
struct LibraryToolbar: ToolbarContent {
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
                AddRulebooksMenuItems(onChooseFiles: onAdd, onScan: onScan)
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
            .toolbar { LibraryToolbar(onAdd: {}, onScan: {}, onSettings: {}) }
    }
    .themed()
}
