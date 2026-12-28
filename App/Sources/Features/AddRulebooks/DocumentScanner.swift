import SwiftUI
import VisionKit

/// Scan the Pages (#56): the system document scanner (the one in Notes and Files: edge detection, perspective
/// correction, several pages, retake and reorder), full screen. Save hands back the pages in order; Cancel nothing.
struct DocumentScanner: UIViewControllerRepresentable {
    var onFinish: ([UIImage]) -> Void
    var onCancel: () -> Void

    /// False on the Simulator and on a Mac: Scan the Pages is hidden there.
    static var isSupported: Bool { VNDocumentCameraViewController.isSupported }

    func makeUIViewController(context: Context) -> VNDocumentCameraViewController {
        let c = VNDocumentCameraViewController()
        c.delegate = context.coordinator
        return c
    }

    func updateUIViewController(_ uiViewController: VNDocumentCameraViewController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    @MainActor
    final class Coordinator: NSObject, @preconcurrency VNDocumentCameraViewControllerDelegate {
        let parent: DocumentScanner

        init(_ parent: DocumentScanner) { self.parent = parent }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
            parent.onFinish((0..<scan.pageCount).map(scan.imageOfPage(at:)))
        }

        func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) { parent.onCancel() }

        func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error) {
            parent.onCancel()
        }
    }
}

extension View {
    /// Presents the scanner while `isPresented`; once it is gone, `onScan` gets the saved pages (none on Cancel),
    /// so the review sheet that follows never presents while the scanner is still leaving.
    func documentScanner(isPresented: Binding<Bool>, onScan: @escaping ([UIImage]) -> Void) -> some View {
        modifier(DocumentScannerPresenter(isPresented: isPresented, onScan: onScan))
    }
}

private struct DocumentScannerPresenter: ViewModifier {
    @Binding var isPresented: Bool
    var onScan: ([UIImage]) -> Void
    @State private var pages: [UIImage] = []

    func body(content: Content) -> some View {
        content.fullScreenCover(isPresented: $isPresented, onDismiss: {
            let scanned = pages
            pages = []
            if !scanned.isEmpty { onScan(scanned) }
        }) {
            DocumentScanner(onFinish: { pages = $0; isPresented = false }, onCancel: { isPresented = false })
                .ignoresSafeArea()
        }
    }
}
