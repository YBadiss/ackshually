import SwiftUI

/// The account page's "Games": whether everything on this device is in the account.
struct LibraryStatusRow: View {
    var status: SyncModel.Status

    var body: some View {
        LabeledContent("Games") {
            switch status {
            case .saved: Text("Saved")
            case .saving: Text("Saving…")
            case .waiting: Text("Not All Saved")
            }
        }
        .accessibilityIdentifier("libraryStatus")
    }
}

#Preview {
    Form { ForEach([SyncModel.Status.saved, .saving, .waiting], id: \.self) { LibraryStatusRow(status: $0) } }.themed()
}
