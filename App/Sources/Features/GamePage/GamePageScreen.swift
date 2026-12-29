import SwiftUI
import AckshuallyCore

/// A game's page (S13) bound to the library (`LibraryModel` from the environment): builds its content from the index
/// and the game's sessions and forwards each action. Removals register with the window's undo manager and show the
/// "Removed Riverfolk · Undo" bar; ＋ Add opens Add a Game (S14) for this game.
struct GamePageScreen: View {
    var gameID: String
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        if let library, let game = library.game(gameID) {
            let log = library.sessions.log(gameID)
            GamePageView(content: GamePageContent(game, sessions: log, isOpening: library.opening == gameID,
                                                  preferred: library.preferredLanguages),
                         actions: actions(library), export: GameExport(game: game, sessions: log), covers: library.covers,
                         loadCover: { await library.loadCover(fileName: $0, pixelWidth: $1, scale: $2) })
                // The review of PDFs picked for this game (My Games presents Add a Game: `addGameSheet`).
                .addRulebooksSheet(library, from: gameID)
                // "Removed Riverfolk · Undo" (#29: removing a book doesn't ask).
                .undoBar(library)
        } else {
            ContentUnavailableView("Game Removed", systemImage: "book.closed")
        }
    }

    private func actions(_ library: LibraryModel) -> GamePageActions {
        let id = gameID
        return GamePageActions(
            continueSession: { if let s = library.sessions.ongoing(id) { library.open(id, s.id) } },
            endSession: { if let s = library.sessions.ongoing(id) { library.endSession(id, s.id) } },
            startSession: { library.startSession(id) },
            continueGameNight: { if let s = library.sessions.ongoing(id) { library.open(id, s.id, gameNight: true) } },
            startGameNight: { library.startSession(id, gameNight: true) },
            ask: { library.ask($0, in: id) },
            openSession: { library.open(id, $0) },
            openAnswer: { library.openAnswer(id, session: $0.sessionID, turn: $0.turnID) },
            toggle: { library.toggle($0, in: id) },
            remove: { library.removeBook($0, from: id, undoManager: undoManager) },
            deleteGame: { library.deleteGame(id, undoManager: undoManager) },
            setRole: { library.setRole($0, in: id, to: $1) },
            renameBook: { library.renameBook($0, in: id, to: $1) },
            renameGame: { library.renameGame(id, to: $0) },
            addBooks: { library.addGame(to: id) },
            setLanguage: { library.setPlayLanguage(id, $0) },
            setBookLanguage: { library.setBookLanguage($0, in: id, to: $1) })
    }
}

#Preview("Sample with an add-on") {
    let library = GamePageFixtures.library()
    NavigationStack { GamePageScreen(gameID: GamePageFixtures.sampleID) }
        .environment(library)
        .themed()
}
#Preview("Removed, Undo bar") {
    let library = GamePageFixtures.library()
    library.removeBook(Library.sampleExpansionFileName, from: GamePageFixtures.sampleID)
    return NavigationStack { GamePageScreen(gameID: GamePageFixtures.sampleID) }
        .environment(library)
        .themed()
}
