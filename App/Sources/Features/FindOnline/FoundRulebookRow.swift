import SwiftUI
import AckshuallyCore

/// A book Find Online found (S15, step 1): a tick (on when official and current), its title, Core / Add-on and the site
/// it's from, the version and language, and a note (an older version is flagged). Open in Browser (the trailing button, apart from the tick) shows the
/// PDF or the page in the in-app browser before ticking. A link (BoardGameGeek, a publisher's page) has no tick:
/// tapping it opens the page there too.
struct FoundRulebookRow: View {
    var row: FindOnlineModel.Row
    var onToggle: () -> Void
    /// The in-app browser on this book's URL.
    var onOpen: () -> Void
    @Environment(\.theme) private var theme

    private var book: FoundRulebook { row.book }

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.s) {
            HStack(alignment: .top, spacing: theme.spacing.m) {
                Button(action: book.downloadable ? onToggle : onOpen) {
                    HStack(alignment: .top, spacing: theme.spacing.l) {
                        leading
                        details
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityElement(children: .combine)
                .accessibilityValue(book.downloadable ? (row.isTicked ? "Ticked" : "Not ticked") : "Link")
                .accessibilityHint(book.downloadable ? "" : "Opens in the browser")
                .accessibilityIdentifier("found-\(book.url.lastPathComponent)")
                // Its own button, so looking at a book never ticks it.
                Button("Open in Browser", systemImage: "safari", action: onOpen)
                    .labelStyle(.iconOnly)
                    .font(.title3)
                    .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                    .contentShape(.rect)
                    .buttonStyle(.borderless)
                    .accessibilityLabel("Open \(book.title) in Browser")
                    .accessibilityIdentifier("preview-\(book.url.lastPathComponent)")
            }
        }
        .padding(.vertical, theme.spacing.xxs)
    }

    @ViewBuilder private var leading: some View {
        if book.downloadable {
            TickBadge(isOn: row.isTicked)
        } else {
            Image(systemName: "arrow.up.right.square")
                .font(.title3)
                .foregroundStyle(theme.colors.tint)
                .frame(minWidth: theme.size.tick)
                .accessibilityHidden(true)
        }
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: theme.spacing.xxs) {
            Text(book.title)
                .font(theme.font.row)
                .foregroundStyle(theme.colors.label)
            Text(FindOnlineContent.kind(book))
                .font(theme.font.gameDetail)
                .foregroundStyle(theme.colors.secondaryLabel)
            if let version = FindOnlineContent.version(book) {
                Text(version)
                    .font(theme.font.gameDetail)
                    .foregroundStyle(theme.colors.secondaryLabel)
            }
            if row.isOtherLanguage, let language = book.language {
                Label("In \(LanguageDisplay.name(language))", systemImage: "globe")
                    .font(theme.font.footnote)
                    .foregroundStyle(theme.colors.secondaryLabel)
                    .accessibilityIdentifier("foundOtherLanguage")
            }
            if let note = book.note {
                Label(note, systemImage: book.isCurrent ? "info.circle" : "clock.arrow.circlepath")
                    .font(theme.font.footnote)
                    .foregroundStyle(book.isCurrent ? theme.colors.secondaryLabel : theme.colors.warning)
                    .accessibilityIdentifier("foundNote")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

}

#Preview("States") {
    List {
        ForEach(FindOnlineFixtures.rows(FindOnlineFixtures.books + [FindOnlineFixtures.link])) { FoundRulebookRow(row: $0, onToggle: {}, onOpen: {}) }
    }
    .themed()
}
#Preview("AX5, dark") {
    List {
        ForEach(FindOnlineFixtures.rows()) { FoundRulebookRow(row: $0, onToggle: {}, onOpen: {}) }
    }
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
