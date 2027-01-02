import SwiftUI

/// A new book being read, in Rules: the meeple at work, and how long is left. What Talk says, small enough to sit on the ask bar.
struct ReadingNote: View {
    /// What the meeple says; another line every few seconds.
    var line: String
    var hint: String
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        HStack(spacing: theme.spacing.l) {
            SmallMeeple(mood: .reading)
            VStack(alignment: .leading, spacing: theme.spacing.xs) {
                Text(line)
                    .font(theme.font.verdict)
                    .foregroundStyle(theme.colors.label)
                    // One line, so that the next one moves nothing.
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                    .minimumScaleFactor(0.7)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("readingLine")
                Text(hint)
                    .font(theme.font.question)
                    .foregroundStyle(theme.colors.secondaryLabel)
                    .accessibilityIdentifier("readingHint")
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .dynamicTypeSize(...theme.layout.maxHeaderTypeSize)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("readingNote")
    }
}

#Preview("Lines") {
    let long = BookReading.underway(pages: 283, seconds: 110), scan = BookReading.underway(pages: 8, seconds: 40, scans: .init(done: 3, total: 8))
    VStack(spacing: 28) {
        ReadingNote(line: long.words(line: 0), hint: long.hint)
        ReadingNote(line: long.words(line: 6), hint: long.hint)
        ReadingNote(line: scan.words(line: 0), hint: scan.hint)
    }
    .padding().themeBackground(\.sheet).themed()
}
#Preview("AX5") {
    let r = BookReading.underway(pages: 283, seconds: 110)
    ReadingNote(line: r.words(line: 0), hint: r.hint).padding().themed().dynamicTypeSize(.accessibility5)
}
