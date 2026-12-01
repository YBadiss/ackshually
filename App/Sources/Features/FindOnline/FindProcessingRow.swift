import SwiftUI
import AckshuallyCore

/// A ticked book on its way (S15, step 3): its title and its steps as chips, in order (download → shrink → read →
/// sort), each waiting, working (with the download's bar), done or failed; a failure says why, with Open in Browser
/// when the site refuses app downloads (the in-app browser gets past it; share the PDF to the app from there).
struct FindProcessingRow: View {
    var item: FindOnlineModel.Item
    var onOpen: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.s) {
            Text(item.book.title)
                .font(theme.font.row)
                .foregroundStyle(theme.colors.label)
            WrapLayout(spacing: theme.spacing.xs) {
                ForEach(FindOnlineModel.Step.allCases, id: \.self) { StepChip(step: $0, state: item.state($0)) }
            }
            if case .working(let f?) = item.state(.download) {
                ProgressView(value: f)
                    .accessibilityLabel("Downloading \(item.book.title)")
            }
            if let failure = item.failure {
                Label(failure.message, systemImage: "exclamationmark.triangle.fill")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.destructive)
                    .accessibilityIdentifier("processingError")
                if failure.openInBrowser {
                    Button("Open in Browser", systemImage: "safari", action: onOpen)
                        .labelStyle(.iconOnly)
                        .font(.title3)
                        .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                        .contentShape(.rect)
                        .buttonStyle(.borderless)
                        .accessibilityLabel("Open \(item.book.title) in Browser")
                        .accessibilityIdentifier("openInBrowser")
                }
            }
        }
        .padding(.vertical, theme.spacing.xxs)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("processing-\(item.book.url.lastPathComponent)")
    }
}

#Preview("Steps") {
    List {
        ForEach(FindOnlineFixtures.processing.items) { FindProcessingRow(item: $0, onOpen: {}) }
        ForEach(FindOnlineFixtures.allFailed.items) { FindProcessingRow(item: $0, onOpen: {}) }
    }
    .themed()
}
#Preview("AX5, dark") {
    List { ForEach(FindOnlineFixtures.processing.items) { FindProcessingRow(item: $0, onOpen: {}) } }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
