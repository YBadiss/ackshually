import SwiftUI

/// "Downloading from ledergames.com…" at the bottom of My Games or a game page while a PDF comes from a link: a glass
/// capsule like the undo bar, with the progress (when the site gives a size) and Cancel. The review opens once it's
/// done.
struct DownloadBar: View {
    var host: String
    /// 0…1; nil: no size yet (indeterminate).
    var fraction: Double?
    var onCancel: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: theme.spacing.l) {
            VStack(alignment: .leading, spacing: theme.spacing.xs) {
                Text("Downloading from \(host)…", comment: "Bar while a rulebook PDF downloads from a link; the site's name")
                    .font(theme.font.undoBar)
                    .foregroundStyle(theme.colors.label)
                    .lineLimit(2)
                if let fraction {
                    ProgressView(value: fraction)
                } else {
                    ProgressView().progressViewStyle(.linear)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: onCancel) {
                Label("Cancel", systemImage: "xmark")
                    .labelStyle(.iconOnly)
                    .font(theme.font.undoBar.weight(.semibold))
                    .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                    .contentShape(.rect)
            }
            .buttonStyle(.borderless)
            .accessibilityIdentifier("cancelDownload")
        }
        .padding(.horizontal, theme.spacing.xl)
        .padding(.vertical, theme.spacing.xs)
        .legibleGlass(in: .capsule)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("downloadBar")
    }
}

#Preview {
    VStack {
        DownloadBar(host: "ledergames.com", fraction: 0.4) {}
        DownloadBar(host: "cdn.shopify.com", fraction: nil) {}
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .bottom)
    .themeBackground(\.groupedBackground)
    .themed()
}

#Preview("AX5, dark, French") {
    DownloadBar(host: "ledergames.com", fraction: 0.7) {}
        .padding()
        .frame(maxHeight: .infinity, alignment: .bottom)
        .themeBackground(\.groupedBackground)
        .themed()
        .dynamicTypeSize(.accessibility5)
        .preferredColorScheme(.dark)
        .previewInFrench()
}
