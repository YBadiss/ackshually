import SwiftUI
import AckshuallyCore

/// My Games' list (S1): the games, most recently opened first. A row opens the game, ready to ask
/// (`GameRoute.game`); long press → Open, Game Settings, Delete; swipe → Delete (full swipe too), at once and undoable like Mail and Notes.
/// Rows use the system's grouped background, so a swipe shapes them like Reminders' rows (#72). No Playing section and no selection (#70). Covers load per visible row through `loadCover`.
struct GameList: View {
    var games: [LibraryEntry]
    var covers: [String: UIImage]
    /// The game whose books are being joined or downloaded before it opens.
    var opening: String? = nil
    var loadCover: (LibraryEntry, _ pixelWidth: Int, _ scale: CGFloat) async -> Void
    /// Opens a game (a tap, or the context menu's Open).
    var onOpen: (LibraryEntry) -> Void = { _ in }
    var onSettings: (LibraryEntry) -> Void = { _ in }
    /// Swipe (a full swipe too) or the context menu → Delete: the game goes at once, undoable (#72).
    var onDelete: (LibraryEntry) -> Void
    /// Under Chess while it's the only game: "Add Your First Game" (nil: not shown).
    var addFirstGame: AddFirstGameRow? = nil
    @Environment(\.theme) private var theme
    @Environment(\.displayScale) private var displayScale

    /// Rendered a bit wider than shown so small text-size changes reuse the same cover.
    private var pixelWidth: Int {
        let px = theme.size.coverWidth * displayScale
        return Int((px / 64).rounded(.up) * 64)
    }

    var body: some View {
        List {
            gameRows
            addFirstGame
        }
        .scrollContentBackground(.hidden)
        .accessibilityIdentifier("gameList")
    }

    private var gameRows: some View {
            ForEach(games) { game in
                row(game)
                    .accessibilityIdentifier("game-\(game.id)")
                    .contextMenu {
                        Button("Open", systemImage: "book") { onOpen(game) }
                        Button("Game Settings", systemImage: "slider.horizontal.3") { onSettings(game) }
                        Divider()
                        Button("Delete", systemImage: "trash", role: .destructive) { onDelete(game) }
                    }
                    .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                        Button("Delete", systemImage: "trash", role: .destructive) { onDelete(game) }
                            .tint(theme.colors.destructive)
                    }
                    .task(id: pixelWidth) { await loadCover(game, pixelWidth, displayScale) }
            }
    }

    private func row(_ game: LibraryEntry) -> some View {
        // Not a link: several books are joined first, and a push refused until then left the next screen's bar with the
        // wrong colours.
        Button { onOpen(game) } label: {
            GameRow(title: game.title, books: game.bookCountText, lastOpened: game.isUntouchedStarter ? nil : game.lastOpened,
                    cover: game.coverBook.flatMap { covers[$0.fileName] }, isOpening: opening == game.id)
                .accessibilityElement(children: .combine)
        }
    }
}

#Preview {
    NavigationStack {
        GameList(games: LibraryFixtures.games, covers: LibraryFixtures.covers,
                 loadCover: { _, _, _ in }, onDelete: { _ in })
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .themeBackground(\.groupedBackground)
    }
    .themed()
}
#Preview("Dark") {
    NavigationStack {
        GameList(games: LibraryFixtures.games, covers: [:], loadCover: { _, _, _ in }, onDelete: { _ in })
            .navigationTitle("My Games")
            .navigationBarTitleDisplayMode(.inline)
            .themeBackground(\.groupedBackground)
    }
    .themed()
    .preferredColorScheme(.dark)
}
