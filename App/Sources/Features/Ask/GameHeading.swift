import SwiftUI

/// The bar's title on every screen of a game: its name, and the add-ons in play under it.
struct GameHeading: Equatable {
    var title: String
    var playing: String?

    init(title: String, playing: String? = nil) {
        self.title = title
        self.playing = playing
    }

    /// A file outside the library has only its name.
    @MainActor init(_ viewer: ViewerModel, in library: LibraryModel?) {
        let game = viewer.place?.gameID.flatMap { library?.game($0) }
        self.init(title: game?.title ?? viewer.rulebook.title, playing: game?.playingText)
    }
}

extension View {
    func gameHeading(_ game: GameHeading) -> some View {
        navigationTitle(game.title)
            .navigationSubtitle(game.playing ?? "")
            .navigationBarTitleDisplayMode(.inline)
    }
}
