import SwiftUI

/// A picked file waiting for the suggestion (S14, "Sorting…"). A scan says the server is reading its first pages
/// (#56): the suggestion waits for their words.
struct SortingRow: View {
    var title: String
    var isReading = false
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: theme.spacing.l) {
            GameCover(image: nil)
            VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                Text(title)
                    .font(theme.font.row)
                    .foregroundStyle(theme.colors.secondaryLabel)
                if isReading {
                    Text("Reading scanned pages…")
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            ProgressView()
        }
        .accessibilityElement(children: .combine)
        .accessibilityValue("Sorting")
    }
}

#Preview {
    List {
        SortingRow(title: "dune-imperium.pdf")
        SortingRow(title: "Scan 28 Nov", isReading: true)
        SortingRow(title: "A very long file name for a rulebook.pdf")
    }
    .themed()
}
