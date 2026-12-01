import SwiftUI

/// ＋'s choices (S14, #56, #57), in My Games' toolbar and on a game page's Add tile: search the publishers' sites
/// (Find Online; "Find Rulebooks" on a game page, its name pre-filled), pick PDFs, or scan paper pages with the
/// system document scanner. All lead to the "Add N Rulebooks" review.
struct AddRulebooksMenuItems: View {
    /// "Find Online" (My Games) or "Find Rulebooks" (a game page).
    var findTitle: LocalizedStringKey = "Find Online"
    /// nil: no server route; Find Online shows, disabled.
    var onFindOnline: (() -> Void)? = nil
    var onChooseFiles: () -> Void
    /// nil: this device has no document camera (the Simulator, a Mac); Scan Pages shows, disabled.
    var onScan: (() -> Void)?

    var body: some View {
        Button(findTitle, systemImage: "globe") { onFindOnline?() }
            .disabled(onFindOnline == nil)
            .accessibilityIdentifier("findOnline")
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
                    AddRulebooksMenuItems(onFindOnline: {}, onChooseFiles: {}, onScan: {})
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
