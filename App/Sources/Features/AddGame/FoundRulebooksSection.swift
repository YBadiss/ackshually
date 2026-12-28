import SwiftUI
import AckshuallyCore

/// The rulebooks found so far for a game, and whether more are being looked for. A row leads to its first page.
struct FoundRulebooksSection: View {
    var found: [FoundRulebook]
    var pages: [String: UIImage]
    var isSearching: Bool
    var loadPage: (FoundRulebook) async -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Section {
            ForEach(found) { book in
                NavigationLink(value: book) { FoundRulebookRow(book: book, page: pages[book.id]) }
                    .accessibilityIdentifier("found-\(book.rank)")
                    .task { await loadPage(book) }
            }
            if isSearching {
                HStack(spacing: theme.spacing.m) {
                    ProgressView()
                    Text("Looking for rulebooks…").foregroundStyle(theme.colors.secondaryLabel)
                }
                .accessibilityElement(children: .combine)
                .accessibilityIdentifier("searchingGame")
            }
        }
        .listRowBackground(theme.colors.card)
    }
}

#Preview("Still looking") {
    NavigationStack {
        List { FoundRulebooksSection(found: AddGameFixtures.found, pages: ["a": AddGameFixtures.page], isSearching: true, loadPage: { _ in }) }
    }
    .themed()
}
