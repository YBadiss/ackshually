import SwiftUI
import AckshuallyCore

/// S15 · Find Online, steps 1–3, one sheet:
///   1. Type or dictate a game and its expansions, and pick the language (#102, the device's by default); the books
///      stream in, that language's first, ticked when official and current (older versions flagged and unticked;
///      books in other languages after them, marked); Open in Browser on each. The step's one action: the
///      **download** icon ("3 selected" under the title).
///   3. **Getting N Books**: each file's steps (download → shrink → read → sort); no action but the close button,
///      and the confirm step comes by itself. Every file failed: **Try Again** and **Back to Results** icons.
/// Step 4 (confirm) is `FoundConfirmView`. The close button (×) cancels at every step. Buttons are icons, each with
/// its VoiceOver label (owner's rule, 2026-12-01).
struct FindOnlineSheet: View {
    var title: String
    @Binding var query: String
    /// The language searched in (#102), picked next to the query.
    @Binding var language: String
    var content: FindOnlineContent
    var isListening = false
    var actions: FindOnlineActions
    @Environment(\.theme) private var theme

    var body: some View {
        NavigationStack {
            List {
                if content.isProcessing {
                    processing
                } else {
                    results
                }
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
            .animation(.default, value: content.rows.map(\.id))
            .navigationTitle(content.isProcessing ? content.processingTitle : title)
            .navigationSubtitle(content.subtitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .cancel, action: actions.cancel)
                        .accessibilityIdentifier("findCancel")
                }
                if !content.isProcessing {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Download", systemImage: "arrow.down.circle", action: actions.download)
                            .disabled(!content.canDownload)
                            .accessibilityLabel(content.downloadLabel)
                            .accessibilityIdentifier("findDownload")
                    }
                }
                if content.phase == .allFailed {
                    ToolbarItemGroup(placement: .bottomBar) {
                        Button("Back to Results", systemImage: "arrow.uturn.backward", action: actions.backToResults)
                            .accessibilityIdentifier("findBackToResults")
                        Spacer()
                        Button("Try Again", systemImage: "arrow.clockwise", action: actions.retry)
                            .accessibilityIdentifier("findTryAgain")
                    }
                }
            }
        }
        .accessibilityIdentifier("findOnlineSheet")
    }

    /// Step 1: the field, what the search is doing, the rows.
    @ViewBuilder private var results: some View {
        Section {
            FindQueryField(text: $query, language: $language, isListening: isListening, onDictate: actions.dictate, onSubmit: actions.search)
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
                    FoundRulebookRow(row: row, onToggle: { actions.toggle(row.id) },
                                     onOpen: { if let page = PreviewPage(row.book) { actions.open(page) } })
                }
            } footer: {
                Text("Ticked: official and current. Nothing is downloaded until you tap the download button.")
            }
            .listRowBackground(theme.colors.card)
        }
    }

    /// Step 3: each ticked file's steps (every file failed: the two ways on are in the bottom bar).
    @ViewBuilder private var processing: some View {
        Section {
            ForEach(content.items) { item in
                FindProcessingRow(item: item, onOpen: { if let page = PreviewPage(item.book) { actions.open(page) } })
            }
        } footer: {
            if let status = content.status { Text(status).accessibilityIdentifier("processingNote") }
        }
        .listRowBackground(theme.colors.card)
    }
}

#Preview("Results") { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("Searching") { FindOnlineFixtureSheet(model: FindOnlineFixtures.searching).themed() }
#Preview("Empty query") { FindOnlineFixtureSheet(model: FindOnlineFixtures.idle).themed() }
#Preview("Nothing found") { FindOnlineFixtureSheet(model: FindOnlineFixtures.nothing).themed() }
#Preview("No official PDF") { FindOnlineFixtureSheet(model: FindOnlineFixtures.noPDF, title: "Find Rulebooks").themed() }
#Preview("Search failed") { FindOnlineFixtureSheet(model: FindOnlineFixtures.failed).themed() }
#Preview("Processing") { FindOnlineFixtureSheet(model: FindOnlineFixtures.processing).themed() }
#Preview("All failed") { FindOnlineFixtureSheet(model: FindOnlineFixtures.allFailed).themed() }
#Preview("AX5") { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { FindOnlineFixtureSheet(model: FindOnlineFixtures.processing).themed().preferredColorScheme(.dark) }
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("Landscape", traits: .landscapeLeft) { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("French, AX5") { FindOnlineFixtureSheet(model: FindOnlineFixtures.results).themed().dynamicTypeSize(.accessibility5).previewInFrench() }
#Preview("French, processing") { FindOnlineFixtureSheet(model: FindOnlineFixtures.processing).themed().previewInFrench() }
