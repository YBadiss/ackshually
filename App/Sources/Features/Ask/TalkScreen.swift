import SwiftUI

/// Talk bound to an open game: its words, microphone and voice (`AskModel`), its cover's colour and its questions to try.
/// The phone stays awake on the table, and goes quiet when the app is left.
struct TalkScreen: View {
    var viewer: ViewerModel
    var library: LibraryModel
    @Environment(\.scenePhase) private var scenePhase

    private var asking: AskModel { viewer.asking }

    var body: some View {
        TalkView(content: asking.content, photos: Bindable(viewer.session).draftPhotos, suggestions: suggestions,
                 tint: CoverTint.backdrop(for: cover), level: { asking.level }, actions: TalkActions(viewer))
            .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .viewerDialogs(model: viewer, active: isOnTop)
            .task(id: "\(viewer.rulebook.signature) \(viewer.session.turns.count)") { await library.tuneEar(for: viewer) }
            .onChange(of: scenePhase) { _, phase in if phase == .background { asking.quiet() } }
            .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
            .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }

    private var isOnTop: Bool { viewer.place.map { library.path.last == $0 } ?? true }

    private var suggestions: [String] {
        guard let id = viewer.place?.gameID, let game = library.game(id) else { return [] }
        return game.questionsToTry(after: library.sessions.log(id))
    }

    private var cover: UIImage? {
        guard let id = viewer.place?.gameID else { return nil }
        return library.game(id)?.coverBook.flatMap { library.covers[$0.fileName] }
    }
}

#Preview {
    let library = GameFixtures.library()
    library.navigationPath = [.game(GameFixtures.sampleID)]
    return LibraryScreen(library: library).themed()
}
