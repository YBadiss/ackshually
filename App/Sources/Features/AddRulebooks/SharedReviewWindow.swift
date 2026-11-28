import SwiftUI

/// The window the shared review (`sharedRulebooksSheet`) is presented from, just above the app's: shown while
/// the review is open, then removed, handing the keyboard back to the app's window.
@MainActor
final class SharedReviewWindow {
    private var window: UIWindow?

    func show(_ library: LibraryModel) {
        guard window == nil, let scene = Self.scene else { return }
        let host = UIHostingController(rootView: SharedReviewHost(library: library) { [weak self] in
            self?.dismissed(library)
        })
        host.view.backgroundColor = .clear
        let w = UIWindow(windowScene: scene)
        w.windowLevel = .normal + 1
        w.backgroundColor = .clear
        w.rootViewController = host
        w.makeKeyAndVisible()
        window = w
    }

    /// The review closed (Add, Cancel, a swipe down): once its sheet is gone, the window goes too. A clear window
    /// left on top would swallow every touch, so this doesn't rely on the sheet's `onDismiss` alone.
    func closeAfterDismissal(_ library: LibraryModel) {
        Task { [weak self] in
            for _ in 0..<40 {  // the sheet's dismissal animation, up to 2 s
                guard let self, let w = self.window else { return }
                if w.rootViewController?.presentedViewController == nil { break }
                try? await Task.sleep(for: .milliseconds(50))
            }
            self?.dismissed(library)
        }
    }

    /// Once per review (the sheet's `onDismiss` or `closeAfterDismissal`, whichever comes first).
    private func dismissed(_ library: LibraryModel) {
        guard window != nil else { return }
        let app = window?.windowScene?.windows.first { $0 !== window && $0.windowLevel == .normal }
        window?.isHidden = true
        window = nil
        app?.makeKey()
        // One new game opens as after ＋, unless the app has a sheet of its own up (it stays where it was).
        library.reviewDismissed(open: app?.rootViewController?.presentedViewController == nil)
    }

    private static var scene: UIWindowScene? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    }
}

/// Clear, under the sheet. The sheet waits for the first appearance, so it presents from a view in a window.
private struct SharedReviewHost: View {
    @Bindable var library: LibraryModel
    var onDismiss: () -> Void
    @State private var appeared = false

    var body: some View {
        Color.clear
            .ignoresSafeArea()
            .onAppear { appeared = true }
            .sheet(isPresented: appeared ? $library.showsSharedReview : .constant(false), onDismiss: onDismiss) {
                AddRulebooksScreen().themed()
            }
            .environment(library)
    }
}
