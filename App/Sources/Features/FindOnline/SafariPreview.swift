import SwiftUI
import SafariServices

/// The in-app browser (`SFSafariViewController`) for a found book (S15): the PDF when the row is a direct link,
/// otherwise its page. Real Safari, so a site's bot check works there, and its Share button can send the PDF to the
/// app. Presented as a sheet; Done closes it.
struct SafariPreview: UIViewControllerRepresentable {
    var url: URL
    var onDone: () -> Void

    func makeUIViewController(context: Context) -> SFSafariViewController {
        let config = SFSafariViewController.Configuration()
        config.entersReaderIfAvailable = false
        let vc = SFSafariViewController(url: url, configuration: config)
        vc.dismissButtonStyle = .done
        vc.delegate = context.coordinator
        return vc
    }

    func updateUIViewController(_ vc: SFSafariViewController, context: Context) {
        context.coordinator.onDone = onDone
    }

    func makeCoordinator() -> Coordinator { Coordinator(onDone: onDone) }

    final class Coordinator: NSObject, SFSafariViewControllerDelegate {
        var onDone: () -> Void
        init(onDone: @escaping () -> Void) { self.onDone = onDone }
        func safariViewControllerDidFinish(_ controller: SFSafariViewController) { onDone() }
    }
}
