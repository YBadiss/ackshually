import SwiftUI
import SafariServices

/// The in-app browser for Search the Web (`SFSafariViewController`): real Safari, so sites and their bot checks work
/// as usual. Its Share sheet gets an "Add to My Games" action: Safari closes, then `onAdd` gets the page on screen
/// (the PDF, once the user opened it). Sharing the PDF to the app the usual way works too.
///
/// Presented by UIKit from an invisible anchor, not wrapped in a SwiftUI sheet: Safari's Done dismisses the
/// controller that presents it, which inside a SwiftUI sheet was the sheet itself (owner's TestFlight report, #57).
struct SafariSearch: UIViewControllerRepresentable {
    @Binding var page: LinkImportModel.Page?
    var onAdd: (URL, LinkImportModel.Page) -> Void

    func makeUIViewController(context: Context) -> UIViewController {
        let anchor = UIViewController()
        anchor.view.isUserInteractionEnabled = false
        anchor.view.backgroundColor = .clear
        return anchor
    }

    func updateUIViewController(_ anchor: UIViewController, context: Context) {
        let coordinator = context.coordinator
        coordinator.onFinish = { page = nil }
        coordinator.onAdd = { [weak anchor] url in
            guard let current = page else { return }
            // Safari (and the share sheet over it) goes first, so the review can present once the download ends.
            anchor?.dismiss(animated: true) { onAdd(url, current) }
        }
        let shown = anchor.presentedViewController as? SFSafariViewController
        if let page, shown == nil, anchor.view.window != nil {
            let config = SFSafariViewController.Configuration()
            config.entersReaderIfAvailable = false
            let safari = SFSafariViewController(url: page.url, configuration: config)
            safari.dismissButtonStyle = .done
            safari.modalPresentationStyle = .pageSheet
            safari.delegate = coordinator
            safari.presentationController?.delegate = coordinator
            anchor.present(safari, animated: true)
        } else if page == nil, let shown, !shown.isBeingDismissed {
            shown.dismiss(animated: true)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    @MainActor final class Coordinator: NSObject, @MainActor SFSafariViewControllerDelegate, @MainActor UIAdaptivePresentationControllerDelegate {
        var onFinish: () -> Void = {}
        var onAdd: (URL) -> Void = { _ in }
        /// Done: Safari has dismissed itself; only the binding is left to clear.
        func safariViewControllerDidFinish(_ controller: SFSafariViewController) { onFinish() }
        /// A swipe down closed it.
        func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { onFinish() }
        /// Share → Add to My Games.
        func safariViewController(_ controller: SFSafariViewController, activityItemsFor URL: URL, title: String?) -> [UIActivity] {
            [AddToLibraryActivity { [weak self] url in self?.onAdd(url) }]
        }
    }
}

/// "Add to My Games" in the in-app browser's Share sheet: hands over the page's URL.
final class AddToLibraryActivity: UIActivity {
    private let handler: (URL) -> Void
    private var url: URL?

    init(handler: @escaping (URL) -> Void) {
        self.handler = handler
        super.init()
    }

    override class var activityCategory: UIActivity.Category { .action }
    override var activityType: UIActivity.ActivityType? { UIActivity.ActivityType("app.ackshually.viewer.addToLibrary") }
    override var activityTitle: String? { String(localized: "Add to My Games", comment: "In-app browser's Share sheet: adds the PDF on screen to the library") }
    override var activityImage: UIImage? { UIImage(systemName: "plus.rectangle.on.folder") }

    override func canPerform(withActivityItems activityItems: [Any]) -> Bool {
        activityItems.contains { ($0 as? URL)?.scheme?.hasPrefix("http") == true }
    }

    override func prepare(withActivityItems activityItems: [Any]) {
        url = activityItems.lazy.compactMap { $0 as? URL }.first { $0.scheme?.hasPrefix("http") == true }
    }

    override func perform() {
        activityDidFinish(true)
        if let url { handler(url) }
    }
}
