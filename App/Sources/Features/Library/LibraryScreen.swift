import SwiftUI
import AckshuallyCore

/// Root of the app (S1 · My Games): the games in a `NavigationStack`, under an inline title (#70). A game row pushes its
/// ask screen, See the Rule its rulebook above it; Back returns. The same stack on every size: on wide screens the
/// rulebook already uses a trailing column for the answer, so a sidebar for the list would leave the PDF a third of the
/// window (see m2-notes, My Games).
struct LibraryScreen: View {
    @Bindable var library: LibraryModel
    @State private var settings = false
    @State private var windowSize = CGSize.zero
    /// Long press → Game Settings.
    @State private var settingsGame: String?
    @State private var showsGameSettings = false
    /// Deletes register here: shake or three-finger swipe undoes them.
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        NavigationStack(path: $library.navigationPath) {
            content
                .undoBar(library)
                // Inline: a large "My Games" adds nothing on the home screen; it stays the ask screen's back label.
                .navigationTitle("My Games")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    LibraryToolbar(onAdd: { library.addGame() }, onSettings: { settings = true })
                }
                .themeBackground(\.groupedBackground)
                .navigationDestination(for: GameRoute.self) { route in
                    // A game is only pushed once it is open, and deleting one pops it: there is always a viewer.
                    if let viewer = library.viewer(for: route.place) {
                        switch route {
                        case .ask: AskScreen(viewer: viewer, library: library)
                        case .rulebook: ViewerScreen(model: viewer, windowSize: windowSize)
                        }
                    }
                }
        }
        .onGeometryChange(for: CGSize.self) { $0.size } action: { windowSize = $0 }
        // On a Mac (Designed for iPad), PDFs dropped on My Games go to the same review as picked ones.
        .dropDestination(for: URL.self) { urls, _ in library.addRulebooks(urls) }
        .sheet(isPresented: $settings) {
            SettingsSheet { settings = false }
                .themed()
        }
        .gameSettingsSheet(isPresented: $showsGameSettings, gameID: settingsGame, library: library)
        // S14: Add a Game, and the review of picked PDFs. An open game presents its own.
        .addBooksSheets(library, active: library.path.isEmpty)
        .environment(library)
    }

    private var addFirstGame: AddFirstGameRow {
        AddFirstGameRow { library.addGame() }
    }

    private func showSettings(of game: LibraryEntry) {
        settingsGame = game.id
        showsGameSettings = true
    }

    @ViewBuilder private var content: some View {
        if !library.isLoaded {
            Color.clear
        } else if library.games.isEmpty {
            EmptyLibraryView(error: library.error, onAdd: { library.addGame() })
        } else {
            GameList(games: library.games, covers: library.covers, opening: library.opening,
                     loadCover: { await library.loadCover(for: $0, pixelWidth: $1, scale: $2) },
                     onOpen: { library.navigationPath = [.game($0.id)] },
                     onSettings: showSettings,
                     onDelete: { library.swipeDelete($0, undoManager: undoManager) },
                     addFirstGame: library.games.allSatisfy(\.isStarter) ? addFirstGame : nil)
                .alert("Couldn't Open the Rulebook", item: $library.error) { _ in } message: { Text($0) }
        }
    }
}

#Preview("Games") { LibraryScreen(library: LibraryFixtures.model()).themed() }
#Preview("Deleted, Undo bar") {
    let library = LibraryFixtures.model()
    library.delete([library.games[0]])
    return LibraryScreen(library: library).themed()
}
#Preview("New account") { LibraryScreen(library: LibraryFixtures.newAccount()).themed() }
#Preview("Empty") { LibraryScreen(library: LibraryFixtures.model(games: [])).themed() }
#Preview("Empty, dark") {
    LibraryScreen(library: LibraryFixtures.model(games: [])).themed().preferredColorScheme(.dark)
}
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    LibraryScreen(library: LibraryFixtures.model()).themed()
}
#Preview("Landscape", traits: .landscapeLeft) { LibraryScreen(library: LibraryFixtures.model()).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    LibraryScreen(library: LibraryFixtures.model()).themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("AX5") { LibraryScreen(library: LibraryFixtures.model()).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { LibraryScreen(library: LibraryFixtures.model()).themed().preferredColorScheme(.dark) }
#Preview("French, AX5") { LibraryScreen(library: LibraryFixtures.model()).themed().dynamicTypeSize(.accessibility5).previewInFrench() }
#Preview("Add a Game") {
    let library = LibraryFixtures.model(finder: ScriptedFinder(AddGameFixtures.found))
    library.addGame()
    return LibraryScreen(library: library).themed()
}
#Preview("French, empty") { LibraryScreen(library: LibraryFixtures.model(games: [])).themed().previewInFrench() }
