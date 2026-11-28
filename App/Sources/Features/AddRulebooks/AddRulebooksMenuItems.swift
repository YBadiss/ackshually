import SwiftUI

/// ＋'s choices (S14, #56), in My Games' toolbar and on a game page's Add tile: pick PDFs, or scan paper pages with
/// the system document scanner. Both lead to the "Add N Rulebooks" review.
struct AddRulebooksMenuItems: View {
    var onChooseFiles: () -> Void
    /// nil: this device has no document camera (the Simulator, a Mac); Scan Pages shows, disabled.
    var onScan: (() -> Void)?

    var body: some View {
        Button("Choose Files", systemImage: "folder", action: onChooseFiles)
            .accessibilityIdentifier("chooseFiles")
        Button("Scan Pages", systemImage: "doc.viewfinder") { onScan?() }
            .disabled(onScan == nil)
            .accessibilityIdentifier("scanPages")
    }
}

#Preview {
    NavigationStack {
        Color.clear
            .toolbar {
                Menu {
                    AddRulebooksMenuItems(onChooseFiles: {}, onScan: {})
                } label: {
                    Label("Add Rulebooks", systemImage: "plus")
                }
            }
    }
    .themed()
}

#Preview("No camera") {
    Menu("Add Rulebooks") { AddRulebooksMenuItems(onChooseFiles: {}, onScan: nil) }.themed()
}
