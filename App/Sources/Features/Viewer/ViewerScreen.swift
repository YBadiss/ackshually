import SwiftUI

/// A game's rulebook, above its questions: the page, the answer over or beside it, and the same bar and buttons as the
/// ask screen. Back, or the book again, goes back to the questions. The title menu has what only matters here: the books,
/// the answer that was closed, its details.
struct ViewerScreen: View {
    var model: ViewerModel
    /// The whole window, measured by the root stack (outside the answer column, so opening it can't
    /// flip the layout).
    var windowSize: CGSize
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        AdaptiveViewerLayout(model: model, document: model.rulebook.pdf, windowSize: windowSize)
            .viewerChrome()
            .gameHeading(GameHeading(model, in: library))
            .toolbarTitleMenu { titleMenu }
            .toolbar {
                GameToolbar(isOnRulebook: true, isInLibrary: model.place?.gameID != nil, presentation: model.presentation) { dismiss() }
            }
            .viewerDialogs(model: model, active: !model.presentation.answerSheetPresented)
    }

    @ViewBuilder private var titleMenu: some View {
        let contents = model.rulebook.contents
        if contents.isJoined {
            Section("Go to Book") {
                ForEach(Array(contents.parts.enumerated()), id: \.element.firstPage) { i, part in
                    Button { model.showBook(i) } label: {
                        Text(part.title)
                        Text("\(part.pageCount) pages", comment: "Viewer title menu: a book's page count")
                    }
                }
            }
        }
        if model.session.answer != nil {
            if !model.sheetVisible {
                Button("Show Answer", systemImage: "text.below.photo") { withAnimation(.snappy) { model.showSheet() } }
            }
            Button("Answer Details", systemImage: "list.bullet.rectangle") { model.presentation.answerDetails = true }
        }
    }
}

#Preview { ViewerPreview().themed() }
#Preview("Nothing asked") { ViewerPreview(state: .idle).themed() }
#Preview("Two books") {
    NavigationStack { ViewerScreen(model: Fixtures.setModel(card: 1), windowSize: CGSize(width: 402, height: 874)) }.themed()
}
#Preview("Dark") { ViewerPreview().themed().preferredColorScheme(.dark) }
