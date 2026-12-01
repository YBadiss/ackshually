import SwiftUI

/// S2: the thin line over the PDF while the server reads a book's scanned pages: "Reading scanned pages 3/8"
/// (or "Waiting to read scanned pages" while it reads another book first). Gone once every page is read.
struct ScanProgressLine: View {
    var done: Int
    var total: Int
    var waiting = false
    @Environment(\.theme) private var theme
    @ScaledMetric(relativeTo: .footnote) private var barHeight: CGFloat = 3

    private var fraction: CGFloat { total > 0 ? CGFloat(min(done, total)) / CGFloat(total) : 0 }

    private var label: String {
        waiting ? String(localized: "Waiting to read scanned pages", comment: "Viewer: the server OCRs another book first")
            : String(localized: "Reading scanned pages \(done)/\(total)", comment: "Viewer: OCR progress, pages done / total")
    }

    var body: some View {
        HStack(spacing: theme.spacing.m) {
            Capsule().fill(theme.colors.separator)
                .overlay {
                    Capsule().fill(theme.colors.tint)
                        .scaleEffect(x: fraction, y: 1, anchor: .leading)
                }
                .frame(height: barHeight)
                .frame(maxWidth: .infinity)
                .animation(.smooth, value: fraction)
                .accessibilityHidden(true)
            Text(label)
                .font(theme.font.footnote)
                .foregroundStyle(theme.colors.secondaryLabel)
                .fixedSize(horizontal: false, vertical: true)
                .layoutPriority(1)
        }
        .padding(.horizontal, theme.spacing.l)
        .padding(.vertical, theme.spacing.xs)
        .legibleGlass(in: .capsule)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label)
        .accessibilityIdentifier("scanProgress")
    }
}

#Preview {
    ScanProgressLine(done: 3, total: 8)
        .padding()
        .frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.pageBackdrop)
        .themed()
}

#Preview("Waiting") {
    ScanProgressLine(done: 0, total: 12, waiting: true)
        .padding()
        .background(Fixtures.pageBackdrop)
        .themed()
}

#Preview("AX5, dark") {
    ScanProgressLine(done: 3, total: 8)
        .padding()
        .background(Fixtures.pageBackdrop)
        .themed()
        .dynamicTypeSize(.accessibility5)
        .preferredColorScheme(.dark)
}
