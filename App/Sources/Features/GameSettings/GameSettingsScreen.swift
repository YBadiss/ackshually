import SwiftUI

/// A game's settings bound to the library. Removing a book can be undone here too. Adding one, or deleting the game, needs
/// the sheet gone first: `leave` closes it, then does it.
struct GameSettingsScreen: View {
    var gameID: String
    var library: LibraryModel
    var onClose: () -> Void
    var leave: (@escaping @MainActor () -> Void) -> Void
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        if let game = library.game(gameID) {
            GameSettingsView(content: GameSettingsContent(game, preferred: library.preferredLanguages),
                             export: GameExport(game: game, sessions: library.sessions.log(gameID)), covers: library.covers,
                             loadCover: { await library.loadCover(fileName: $0, pixelWidth: $1, scale: $2) },
                             actions: actions, onClose: onClose)
                .undoBar(library)
        }
    }

    private var actions: GameSettingsActions {
        let id = gameID, library = library, undoManager = undoManager
        return GameSettingsActions(
            toggle: { library.toggle($0, in: id) },
            setLanguage: { library.setPlayLanguage(id, $0) },
            setRole: { library.setRole($0, in: id, to: $1) },
            renameBook: { library.renameBook($0, in: id, to: $1) },
            setBookLanguage: { library.setBookLanguage($0, in: id, to: $1) },
            removeBook: { library.removeBook($0, from: id, undoManager: undoManager) },
            addBook: { leave { library.addGame(to: id) } },
            renameGame: { library.renameGame(id, to: $0) },
            deleteGame: { leave { library.deleteGame(id, undoManager: undoManager) } })
    }
}

/// The sheet, over a game or My Games, for the game it's given.
private struct GameSettingsSheet: ViewModifier {
    @Binding var isPresented: Bool
    var gameID: String?
    var library: LibraryModel?
    @State private var next: (@MainActor () -> Void)?

    func body(content: Content) -> some View {
        content.sheet(isPresented: $isPresented, onDismiss: dismissed) {
            if let gameID, let library {
                GameSettingsScreen(gameID: gameID, library: library, onClose: { isPresented = false }, leave: { next = $0; isPresented = false })
                    .themed()
            }
        }
    }

    private func dismissed() {
        let action = next
        next = nil
        action?()
    }
}

extension View {
    func gameSettingsSheet(isPresented: Binding<Bool>, gameID: String?, library: LibraryModel?) -> some View {
        modifier(GameSettingsSheet(isPresented: isPresented, gameID: gameID, library: library))
    }
}
