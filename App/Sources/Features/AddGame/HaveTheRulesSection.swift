import SwiftUI

/// Under Add a Game's search: a PDF from Files, or paper pages.
struct HaveTheRulesSection: View {
    var onChooseFiles: () -> Void
    /// nil: no document camera (the Simulator, a Mac).
    var onScan: (() -> Void)?

    var body: some View {
        Section("I already have the rules") {
            Button("Choose a PDF", systemImage: "folder", action: onChooseFiles)
                .accessibilityIdentifier("chooseFiles")
            if let onScan {
                Button("Scan the Pages", systemImage: "doc.viewfinder", action: onScan)
                    .accessibilityIdentifier("scanPages")
            }
        }
    }
}

#Preview { List { HaveTheRulesSection(onChooseFiles: {}, onScan: {}) }.themed() }
#Preview("No camera, French") { List { HaveTheRulesSection(onChooseFiles: {}, onScan: nil) }.themed().previewInFrench() }
