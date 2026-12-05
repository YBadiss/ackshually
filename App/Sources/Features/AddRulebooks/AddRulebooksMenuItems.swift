import SwiftUI

/// ＋'s choices (S14), in My Games' toolbar and on a game page's Add tile: search the web for the rulebook PDF (the
/// in-app browser; Share → Add to My Games brings it in), paste a link to a PDF, pick PDFs, or scan paper pages with
/// the system document scanner. All lead to the "Add N Rulebooks" review.
struct AddRulebooksMenuItems: View {
    var onSearchWeb: () -> Void
    var onPasteLink: () -> Void
    var onChooseFiles: () -> Void
    /// nil: this device has no document camera (the Simulator, a Mac); Scan Pages shows, disabled.
    var onScan: (() -> Void)?

    var body: some View {
        Button("Search the Web", systemImage: "safari", action: onSearchWeb)
            .accessibilityIdentifier("searchWeb")
        Button("Paste a Link", systemImage: "link", action: onPasteLink)
            .accessibilityIdentifier("pasteLink")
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
                    AddRulebooksMenuItems(onSearchWeb: {}, onPasteLink: {}, onChooseFiles: {}, onScan: {})
                } label: {
                    Label("Add Rulebooks", systemImage: "plus")
                }
            }
    }
    .themed()
}

#Preview("No camera, French") {
    Menu("Add Rulebooks") { AddRulebooksMenuItems(onSearchWeb: {}, onPasteLink: {}, onChooseFiles: {}, onScan: nil) }
        .themed()
        .previewInFrench()
}
