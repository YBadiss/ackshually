import SwiftUI
import AckshuallyCore

/// Root of the app (S1 · My Games): the games in a `NavigationStack`, under an inline title (#70); a game row pushes the
/// game's page (S13), a session pushes the viewer above its game's page (S12); Back returns. The same stack on every size: on wide
/// screens the viewer already uses a trailing inspector column for the answer, so a
/// sidebar for the list would leave the PDF a third of the window (see m2-notes, My Games).
struct LibraryScreen: View {
    @Bindable var library: LibraryModel
    var voice: AskController
    @State private var importing = false
    @State private var scanning = false
    @State private var settings = false
    @State private var windowSize = CGSize.zero
    /// Long press → Rename…: the game being renamed and the alert's text.
    @State private var renaming: LibraryEntry?
    @State private var isRenaming = false
    @State private var newName = ""
    /// Deletes register here: shake or three-finger swipe undoes them.
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        NavigationStack(path: $library.navigationPath) {
            content
                .undoBar(library)
                // Inline: a large "My Games" adds nothing on the home screen; it stays the game page's back label.
                .navigationTitle("My Games")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    LibraryToolbar(onSearchWeb: { library.links.askToSearch() }, onPasteLink: { library.links.askForLink() },
                                   onAdd: { importing = true }, onScan: DocumentScanner.isSupported ? { scanning = true } : nil,
                                   onSettings: { settings = true })
                }
                .themeBackground(\.groupedBackground)
                .navigationDestination(for: GameRoute.self) { route in
                    switch route {
                    case .game(let id):
                        GamePageScreen(gameID: id)
                    case .session, .file:
                        ViewerScreen(model: library.viewer(for: route), voice: voice, windowSize: windowSize)
                    }
                }
        }
        .onGeometryChange(for: CGSize.self) { $0.size } action: { windowSize = $0 }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.pdf], allowsMultipleSelection: true) { result in
            if case .success(let urls) = result { library.addRulebooks(urls) }
        }
        .documentScanner(isPresented: $scanning) { library.addScan($0) }
        // On a Mac (Designed for iPad), PDFs dropped on My Games go the same way as ＋.
        .dropDestination(for: URL.self) { urls, _ in library.addRulebooks(urls) }
        .sheet(isPresented: $settings) {
            SettingsSheet { settings = false }
                .themed()
        }
        // ＋ → Search the Web / Paste a Link (on My Games and every game page), then S14: ＋ → "Add N Rulebooks".
        .linkImport(library.links)
        .addRulebooksSheet(library)
        .alert("Rename Game", isPresented: $isRenaming, presenting: renaming) { game in
            TextField("Name", text: $newName)
                .accessibilityIdentifier("renameGameField")
            Button(role: .cancel) {}
            Button("Rename") { library.renameGame(game.id, to: newName) }
        }
        .environment(library)
    }

    private var addFirstGame: AddFirstGameRow {
        AddFirstGameRow(onSearchWeb: { library.links.askToSearch() }, onPasteLink: { library.links.askForLink() },
                        onChooseFiles: { importing = true }, onScan: DocumentScanner.isSupported ? { scanning = true } : nil)
    }

    private func rename(_ game: LibraryEntry) {
        renaming = game
        newName = game.title
        isRenaming = true
    }

    @ViewBuilder private var content: some View {
        if !library.isLoaded {
            Color.clear
        } else if library.games.isEmpty {
            EmptyLibraryView(error: library.error, onAdd: { importing = true }, onSearchWeb: { library.links.askToSearch() })
        } else {
            GameList(games: library.games, covers: library.covers,
                     loadCover: { await library.loadCover(for: $0, pixelWidth: $1, scale: $2) },
                     onOpen: { library.navigationPath = [.game(id: $0.id)] },
                     onRename: rename,
                     onDelete: { library.swipeDelete($0, undoManager: undoManager) },
                     addFirstGame: library.games.allSatisfy(\.isStarter) ? addFirstGame : nil)
                .alert("Couldn't Open the Rulebook", item: $library.error) { _ in } message: { Text($0) }
        }
    }
}

#Preview("Games") { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed() }
#Preview("Deleted, Undo bar") {
    let library = LibraryFixtures.model()
    library.delete([library.games[0]])
    return LibraryScreen(library: library, voice: AskController()).themed()
}
#Preview("New account") { LibraryScreen(library: LibraryFixtures.newAccount(), voice: AskController()).themed() }
#Preview("Empty") { LibraryScreen(library: LibraryFixtures.model(games: []), voice: AskController()).themed() }
#Preview("Empty, dark") {
    LibraryScreen(library: LibraryFixtures.model(games: []), voice: AskController()).themed().preferredColorScheme(.dark)
}
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed()
}
#Preview("Landscape", traits: .landscapeLeft) { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("AX5") { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed().preferredColorScheme(.dark) }
#Preview("Playing") {
    let library = GamePageFixtures.library()
    if let game = library.game(GamePageFixtures.sampleID) { library.sessions.start(game) }
    return LibraryScreen(library: library, voice: AskController()).themed()
}
#Preview("French, AX5") { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()).themed().dynamicTypeSize(.accessibility5).previewInFrench() }
#Preview("Downloading from a link") {
    let library = LibraryFixtures.model(downloads: ScriptedDownloader(delay: .seconds(3600)))
    library.links.add(link: "https://ledergames.com/rules.pdf", gameID: nil)
    return LibraryScreen(library: library, voice: AskController()).themed()
}
#Preview("French, empty") { LibraryScreen(library: LibraryFixtures.model(games: []), voice: AskController()).themed().previewInFrench() }
