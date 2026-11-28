import SwiftUI

/// My Games' toolbar: Settings and ＋ Add Rulebooks. No Select (#70): a game is deleted by swipe or its long-press
/// menu, and Settings → Remove All Games clears everything.
struct LibraryToolbar: ToolbarContent {
    var onAdd: () -> Void
    var onSettings: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            Button("Settings", systemImage: "gearshape", action: onSettings)
                .accessibilityIdentifier("settings")
        }
        ToolbarItem(placement: .primaryAction) {
            Button("Add Rulebooks", systemImage: "plus", action: onAdd)
                .accessibilityIdentifier("addRulebook")
        }
    }
}

#Preview {
    NavigationStack {
        List {}
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { LibraryToolbar(onAdd: {}, onSettings: {}) }
    }
    .themed()
}
