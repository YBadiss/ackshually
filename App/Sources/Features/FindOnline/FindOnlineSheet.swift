import SwiftUI
import AckshuallyCore

/// S15 · Find Online: type or dictate a game and its expansions, the server searches the publishers' sites, and the
/// books stream in as rows, ticked when official and current (older versions are flagged and unticked). Add N has
/// the server download each ticked book; each row shows its progress or why it failed. Then the review (S14) opens
/// with the books already grouped under their game.
struct FindOnlineSheet: View {
    var title: String
    @Binding var query: String
    var content: FindOnlineContent
    var isListening = false
    var actions: FindOnlineActions
    @Environment(\.theme) private var theme

    private var isDownloading: Bool { content.phase == .downloading }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    FindQueryField(text: $query, isListening: isListening, onDictate: isDownloading ? nil : actions.dictate,
                                   onSubmit: actions.search)
                } footer: {
                    if content.phase == .idle {
                        Text("Finds the official rulebook PDFs on the publishers' sites. Name the expansions you have.")
                    }
                }
                .listRowBackground(theme.colors.card)

                if let status = content.status {
                    Section {
                        FindStatusRow(text: status, isWorking: content.isWorking, isFailure: content.isFailure,
                                      onRetry: content.isFailure && content.canSearch ? actions.search : nil)
                    }
                    .listRowBackground(theme.colors.card)
                }

                if !content.rows.isEmpty {
                    Section {
                        ForEach(content.rows) { row in
                            FoundRulebookRow(row: row, isEnabled: !isDownloading,
                                             onToggle: { actions.toggle(row.id) }, onOpen: { if let page = PreviewPage(row.book) { actions.open(page) } })
                        }
                    } footer: {
                        Text("Ticked: official and current. Downloads come from the publishers' sites.")
                    }
                    .listRowBackground(theme.colors.card)
                }
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
            .animation(.default, value: content.rows.map(\.id))
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel", role: .cancel, action: actions.cancel)
                        .accessibilityIdentifier("findCancel")
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button(content.addTitle, role: .confirm, action: actions.add)
                        .disabled(!content.canAdd)
                        .accessibilityIdentifier("findAdd")
                }
            }
        }
        .accessibilityIdentifier("findOnlineSheet")
    }
}

#Preview("Results") { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("Searching") { FindOnlineFixtureSheet(model: FindOnlineFixtures.searching).themed() }
#Preview("Empty query") { FindOnlineFixtureSheet(model: FindOnlineFixtures.idle).themed() }
#Preview("Nothing found") { FindOnlineFixtureSheet(model: FindOnlineFixtures.nothing).themed() }
#Preview("No official PDF") { FindOnlineFixtureSheet(model: FindOnlineFixtures.noPDF, title: "Find Rulebooks").themed() }
#Preview("Search failed") { FindOnlineFixtureSheet(model: FindOnlineFixtures.failed).themed() }
#Preview("Downloading") { FindOnlineFixtureSheet(model: FindOnlineFixtures.downloading).themed() }
#Preview("Download failed") { FindOnlineFixtureSheet(model: FindOnlineFixtures.downloadFailed).themed() }
#Preview("AX5") { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { FindOnlineFixtureSheet(model: FindOnlineFixtures.downloadFailed).themed().preferredColorScheme(.dark) }
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("Landscape", traits: .landscapeLeft) { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed().environment(\.horizontalSizeClass, .regular)
}
