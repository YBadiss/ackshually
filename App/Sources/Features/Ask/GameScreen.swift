import SwiftUI

/// An open game, in the mode it's asked about in: Talk or Rules, under the same bar.
struct GameScreen: View {
    var viewer: ViewerModel
    var library: LibraryModel
    var windowSize: CGSize

    var body: some View {
        Group {
            switch viewer.mode {
            case .talk: TalkScreen(viewer: viewer, library: library)
            case .rules: ViewerScreen(model: viewer, windowSize: windowSize)
            }
        }
        .gameHeading(GameHeading(viewer, in: library))
        .toolbar {
            GameToolbar(mode: viewer.mode, isInLibrary: viewer.place?.gameID != nil, presentation: viewer.presentation,
                        onSwitch: { library.switchMode(viewer) })
        }
        // What the meeple says while it checks or reads keeps changing: it isn't stuck.
        .task(id: viewer.asking.isWaiting) { await viewer.asking.keepTalking() }
    }
}

#Preview {
    let library = GameFixtures.library()
    library.navigationPath = [.game(GameFixtures.sampleID)]
    return LibraryScreen(library: library).themed()
}
