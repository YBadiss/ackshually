import SwiftUI
import AckshuallyCore

/// Add a Game (S14): type a name, see up to five rulebooks as they're found, look at the first page of one, Add. Or, for
/// someone who has them: Choose a PDF or Scan the Pages, which go to the "Add N Rulebooks" review.
struct AddGameScreen: View {
    @Bindable var model: AddGameModel
    /// Picked PDFs or scanned pages: the sheet closes, then their review opens.
    var onFiles: ([URL]) -> Void
    var onScan: ([UIImage]) -> Void
    var canScan = DocumentScanner.isSupported
    @State private var isChoosing = false
    @State private var isScanning = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.theme) private var theme

    var body: some View {
        NavigationStack(path: $model.path) {
            List {
                Section {
                    GameSearchField(name: $model.name, canSearch: model.canSearch, startsFocused: model.search == .notYet, onSearch: model.start)
                } footer: {
                    if model.path.isEmpty, let error = model.error {
                        Text(error).foregroundStyle(theme.colors.warning).accessibilityIdentifier("addGameError")
                    }
                }
                .listRowBackground(theme.colors.card)
                if !model.found.isEmpty || model.search == .running {
                    FoundRulebooksSection(found: model.found, pages: model.small, isSearching: model.search == .running,
                                          loadPage: { await model.loadPage(of: $0, large: false) })
                } else if model.search == .done, model.error == nil {
                    Section {} footer: {
                        Text("No rulebook found. Try another spelling.").accessibilityIdentifier("nothingFound")
                    }
                }
                // Not while results come in: they would push it from under a finger.
                if model.search != .running {
                    HaveTheRulesSection(onChooseFiles: { isChoosing = true }, onScan: canScan ? { isScanning = true } : nil)
                        .listRowBackground(theme.colors.card)
                }
            }
            .scrollContentBackground(.hidden)
            .themeBackground(\.groupedBackground)
            .navigationTitle(model.gameID == nil ? "Add a Game" : "Add a Rulebook")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .cancel) { dismiss() }
                        .accessibilityIdentifier("addGameCancel")
                }
            }
            .navigationDestination(for: FoundRulebook.self) { book in
                FoundRulebookPage(book: book, page: model.large[book.id] ?? model.small[book.id], isAdding: model.isAdding,
                                  error: model.error, onAdd: { model.add(book) })
                    .task { await model.loadPage(of: book, large: true) }
            }
        }
        .interactiveDismissDisabled(model.isAdding)
        .fileImporter(isPresented: $isChoosing, allowedContentTypes: [.pdf], allowsMultipleSelection: true) { result in
            if case .success(let urls) = result, !urls.isEmpty { onFiles(urls) }
        }
        .documentScanner(isPresented: $isScanning, onScan: onScan)
    }
}

extension View {
    /// Add a Game while `library.adding` is set, over My Games or an open game: the view in front (`active`) presents it.
    func addGameSheet(_ library: LibraryModel, active: Bool = true) -> some View {
        @Bindable var library = library
        return sheet(item: active ? $library.adding : .constant(nil), onDismiss: { library.addGameDismissed() }) { model in
            AddGameScreen(model: model, onFiles: { library.addInstead(files: $0) }, onScan: { library.addInstead(scan: $0) })
                .themed()
        }
    }
}

#Preview("Which game?") { AddGameFixtures.screen(AddGameModel(finder: ScriptedFinder())) }
#Preview("Found") { AddGameFixtures.screen(AddGameFixtures.searched()) }
#Preview("Searching, dark") {
    AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder(AddGameFixtures.found, ends: false))).preferredColorScheme(.dark)
}
#Preview("Nothing found, French") { AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder([]))).previewInFrench() }
#Preview("Failed") { AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder([], failure: URLError(.notConnectedToInternet)))) }
#Preview("AX5") { AddGameFixtures.screen(AddGameFixtures.searched()).dynamicTypeSize(.accessibility5) }
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) { AddGameFixtures.screen(AddGameFixtures.searched()) }
#Preview("Landscape", traits: .landscapeLeft) { AddGameFixtures.screen(AddGameFixtures.searched()) }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    AddGameFixtures.screen(AddGameFixtures.searched()).environment(\.horizontalSizeClass, .regular)
}
