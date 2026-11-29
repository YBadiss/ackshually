import SwiftUI
import SafariServices

/// The in-app browser (`SFSafariViewController`) for a found book (S15): the PDF when the row is a direct link,
/// otherwise its page. Real Safari, so a site's bot check works there, and its Share button can send the PDF to the
/// app. It rises from the bottom as a sheet over Find Online.
///
/// Presented by UIKit from an invisible anchor inside the Find Online sheet, not wrapped in a SwiftUI sheet: Safari's
/// Done dismisses the controller that presents it, which inside a SwiftUI sheet was the Find Online sheet itself, so
/// Done closed everything (owner's TestFlight report). Presented this way, Done closes only the browser.
struct SafariPresenter: UIViewControllerRepresentable {
    @Binding var page: PreviewPage?

    func makeUIViewController(context: Context) -> UIViewController {
        let anchor = UIViewController()
        anchor.view.isUserInteractionEnabled = false
        anchor.view.backgroundColor = .clear
        return anchor
    }

    func updateUIViewController(_ anchor: UIViewController, context: Context) {
        context.coordinator.onFinish = { page = nil }
        let shown = anchor.presentedViewController as? SFSafariViewController
        if let page, shown == nil, anchor.view.window != nil {
            let config = SFSafariViewController.Configuration()
            config.entersReaderIfAvailable = false
            let safari = SFSafariViewController(url: page.url, configuration: config)
            safari.dismissButtonStyle = .done
            safari.modalPresentationStyle = .pageSheet
            safari.delegate = context.coordinator
            safari.presentationController?.delegate = context.coordinator
            anchor.present(safari, animated: true)
        } else if page == nil, let shown, !shown.isBeingDismissed {
            shown.dismiss(animated: true)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    @MainActor final class Coordinator: NSObject, @MainActor SFSafariViewControllerDelegate, @MainActor UIAdaptivePresentationControllerDelegate {
        var onFinish: () -> Void = {}
        /// Done: Safari has dismissed itself; only the binding is left to clear.
        func safariViewControllerDidFinish(_ controller: SFSafariViewController) { onFinish() }
        /// A swipe down closed it.
        func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { onFinish() }
    }
}
