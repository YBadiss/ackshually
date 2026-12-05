import SwiftUI
import AckshuallyCore

/// Find Online (S15) bound to the library (from the environment): steps 1–3 from its `FindOnlineModel` (with
/// dictation and the in-app browser as a sheet over it), step 4 from its `foundStage`. One sheet throughout; the
/// library closes it (Cancel, or after Create / Add, which opens the game's page).
struct FindOnlineScreen: View {
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @State private var speech = SpeechInput()
    @Environment(\.dependencies) private var dependencies
    @State private var preview: PreviewPage?

    var body: some View {
        Group {
            if let library, let model = library.findOnline {
                if model.phase == .confirm, let stage = library.foundStage {
                    FoundConfirmView(
                        content: FoundConfirmContent(stage: stage, games: library.games),
                        covers: library.covers,
                        loadCover: { await library.loadCover(fileName: $0, pixelWidth: $1, scale: $2) },
                        actions: FoundConfirmActions(
                            setRole: { library.setFoundRole($0, $1) },
                            setCreatesNew: { library.setFoundCreatesNew($0) },
                            confirm: { library.confirmFound() },
                            cancel: { library.cancelFindOnline() }))
                } else {
                    steps(model, library)
                }
            } else {
                Color.clear
            }
        }
        .alert("Dictation", item: $speech.error) { _ in } message: { Text($0) }
        // The in-app browser, presented by UIKit from inside this sheet (see SafariPresenter): its Done closes only it.
        .background(SafariPresenter(page: $preview).accessibilityHidden(true))
        .onDisappear { stopDictation() }
    }

    /// Steps 1–3.
    private func steps(_ model: FindOnlineModel, _ library: LibraryModel) -> some View {
        @Bindable var model = model
        return FindOnlineSheet(
            title: model.gameID == nil ? String(localized: "Find Online") : String(localized: "Find Rulebooks"),
            query: $model.query,
            language: $model.language,
            content: FindOnlineContent(model),
            isListening: speech.isRecording,
            actions: FindOnlineActions(
                search: { stopDictation(); model.search() },
                toggle: { model.toggle($0) },
                download: { stopDictation(); model.download() },
                retry: { model.retry() },
                backToResults: { model.backToResults() },
                cancel: { stopDictation(); library.cancelFindOnline() },
                open: { preview = $0 },
                dictate: { dictate(model) }))
            .onChange(of: speech.transcript) { _, text in if speech.isRecording, !text.isEmpty { model.query = text } }
    }

    private func dictate(_ model: FindOnlineModel) {
        if speech.isRecording {
            let text = speech.stop()
            if !text.isEmpty { model.query = text }
            model.search()
        } else {
            // The search's language (its menu), so a French title is heard as French.
            speech.context = SpeechContext(language: model.language)
            speech.engine = VoiceEngine.chosen(by: dependencies.settings)
            Task { await speech.start() }
        }
    }

    private func stopDictation() {
        if speech.isRecording { speech.stop() }
    }
}

extension View {
    /// Presents Find Online while `library` has a search started here (`gameID` nil: My Games). Closing it after
    /// Create / Add opens the game's page.
    func findOnlineSheet(_ library: LibraryModel, from gameID: String? = nil) -> some View {
        sheet(isPresented: Binding(get: { library.showsFindOnline(from: gameID) },
                                   set: { if !$0 { library.cancelFindOnline() } }),
              onDismiss: { library.findOnlineDismissed() }) {
            FindOnlineScreen()
                .environment(library)
                .themed()
        }
    }
}
