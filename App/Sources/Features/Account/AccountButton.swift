import SwiftUI

/// A Form button that shows a spinner while the server is asked.
struct AccountButton: View {
    var title: LocalizedStringKey
    var isWorking: Bool
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack {
                Text(title)
                Spacer()
                if isWorking { ProgressView() }
            }
        }
    }
}

#Preview {
    Form {
        Section { AccountButton(title: "Send Code", isWorking: true, action: {}) } footer: { AccountError(text: "Couldn't reach the server.") }
    }
    .themed()
}
