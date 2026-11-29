import SwiftUI
import AckshuallyCore

/// Find Online (S15) bound to the library's `FindOnlineModel` (from the environment), with dictation and the in-app
/// browser (a sheet over it) for looking at a book before ticking it. Closes itself once every ticked book is
/// downloaded; the library then opens the review (S14).
struct FindOnlineScreen: View {
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @Environment(\.dismiss) private var dismiss
    @State private var speech = SpeechInput()
    @State private var preview: PreviewPage?

    var body: some View {
        if let library, let model = library.findOnline {
            @Bindable var model = model
            FindOnlineSheet(
                title: model.gameID == nil ? "Find Online" : "Find Rulebooks",
                query: $model.query,
                content: FindOnlineContent(model),
                isListening: speech.isRecording,
                actions: FindOnlineActions(
                    search: { stopDictation(); model.search() },
                    toggle: { model.toggle($0) },
                    add: { model.add() },
                    cancel: { stopDictation(); library.cancelFindOnline(); dismiss() },
                    open: { preview = $0 },
                    dictate: { dictate(model) }))
                .onChange(of: speech.transcript) { _, text in if speech.isRecording, !text.isEmpty { model.query = text } }
                .onChange(of: model.finished != nil) { _, done in if done { dismiss() } }
                .alert("Dictation", item: $speech.error) { _ in } message: { Text($0) }
                .sheet(item: $preview) { page in
                    SafariPreview(url: page.url) { preview = nil }
                        .ignoresSafeArea()
                }
                .onDisappear { stopDictation() }
        } else {
            Color.clear
        }
    }

    private func dictate(_ model: FindOnlineModel) {
        if speech.isRecording {
            let text = speech.stop()
            if !text.isEmpty { model.query = text }
            model.search()
        } else {
            Task { await speech.start() }
        }
    }

    private func stopDictation() {
        if speech.isRecording { speech.stop() }
    }
}

extension View {
    /// Presents Find Online while `library` has a search started here (`gameID` nil: My Games). Closing it hands the
    /// downloaded books to the review (S14), which this view presents next with `addRulebooksSheet`.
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
