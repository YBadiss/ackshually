import SwiftUI

/// Shows the library's undo bar ("Deleted Root · Undo", "Removed Riverfolk · Undo") at the bottom of a screen
/// (My Games, game settings), and lets it go after `theme.layout.undoBarDuration`; the undo itself stays (shake)
/// until the app goes to the background.
struct UndoBarInset: ViewModifier {
    var library: LibraryModel
    @Environment(\.theme) private var theme

    func body(content: Content) -> some View {
        content.safeAreaInset(edge: .bottom) {
            if let removal = library.undoBar {
                UndoBar(message: removal.message) { withAnimation(.snappy) { library.undo(removal) } }
                    .padding(.horizontal, theme.spacing.xl)
                    .padding(.bottom, theme.spacing.m)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .task(id: removal.id) {
                        // Only a timer that ran its course dismisses. A cancelled one (the bar's view was rebuilt,
                        // e.g. the list giving way to the empty state after the last game was deleted) must not:
                        // `try?` used to swallow the cancellation and dismiss the bar 60 ms after it showed (#72).
                        do { try await Task.sleep(for: theme.layout.undoBarDuration) } catch { return }
                        withAnimation(.snappy) { library.dismissUndoBar(removal) }
                    }
            }
        }
    }
}

extension View {
    func undoBar(_ library: LibraryModel) -> some View { modifier(UndoBarInset(library: library)) }
}
