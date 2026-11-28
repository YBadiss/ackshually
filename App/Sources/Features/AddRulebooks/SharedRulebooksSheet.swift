import SwiftUI

extension View {
    /// PDFs shared to the app (#55): "Add N Rulebooks" over whatever is on screen (My Games, a game, the viewer
    /// with its answer sheet, Settings), from a window of its own just above the app's (`SharedReviewWindow`).
    /// A sheet from the root can't present while another one is up, and closing what's open would lose the
    /// user's place; this way nothing under it changes, and it doesn't depend on the app's navigation.
    /// Apply once, at the root.
    func sharedRulebooksSheet(_ library: LibraryModel) -> some View {
        modifier(SharedRulebooksPresenter(library: library))
    }
}

private struct SharedRulebooksPresenter: ViewModifier {
    var library: LibraryModel
    @State private var window = SharedReviewWindow()

    func body(content: Content) -> some View {
        content.onChange(of: library.showsSharedReview, initial: true) { _, shows in
            if shows { window.show(library) } else { window.closeAfterDismissal(library) }
        }
    }
}
