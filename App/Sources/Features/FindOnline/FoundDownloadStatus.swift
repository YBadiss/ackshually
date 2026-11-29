import SwiftUI

/// A found book's download (S15), under its row once Add is tapped: waiting, a progress bar, done, or why it failed,
/// with Open in Browser when the site refuses app downloads (the in-app browser gets past its bot check; share the PDF
/// to the app from there).
struct FoundDownloadStatus: View {
    var download: FindOnlineModel.Download
    /// For VoiceOver ("Downloading Law of Woodland Court").
    var title: String
    var onOpen: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        switch download {
        case .none:
            EmptyView()
        case .waiting:
            Text("Waiting…")
                .font(theme.font.footnote)
                .foregroundStyle(theme.colors.secondaryLabel)
        case .loading(let fraction):
            ProgressView(value: fraction)
                .accessibilityLabel("Downloading \(title)")
        case .done:
            Label("Downloaded", systemImage: "checkmark.circle.fill")
                .font(theme.font.footnote)
                .foregroundStyle(theme.colors.stated)
        case .failed(let message, let openInBrowser):
            VStack(alignment: .leading, spacing: theme.spacing.xs) {
                Label(message, systemImage: "exclamationmark.triangle.fill")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.destructive)
                    .accessibilityIdentifier("foundError")
                if openInBrowser {
                    Button("Open in Browser", systemImage: "safari", action: onOpen)
                        .font(theme.font.footnote)
                        .buttonStyle(.borderless)
                        .accessibilityIdentifier("openInSafari")
                }
            }
        }
    }
}

#Preview("States") {
    List {
        FoundDownloadStatus(download: .waiting, title: "Rules", onOpen: {})
        FoundDownloadStatus(download: .loading(0.4), title: "Rules", onOpen: {})
        FoundDownloadStatus(download: .done, title: "Rules", onOpen: {})
        FoundDownloadStatus(download: .failed("Not a PDF", openInBrowser: false), title: "Rules", onOpen: {})
        FoundDownloadStatus(download: .failed("The site doesn't allow app downloads. Open it in Safari", openInBrowser: true), title: "Rules", onOpen: {})
    }
    .themed()
}
