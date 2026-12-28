import SwiftUI

/// Hides the whole system sheet this view is in, its glass included: SwiftUI can only hide the sheet's content, and
/// iOS draws its own glass behind that.
struct SheetVisibility: UIViewControllerRepresentable {
    var hidden: Bool

    func makeUIViewController(context: Context) -> UIViewController { UIViewController() }

    func updateUIViewController(_ controller: UIViewController, context: Context) {
        controller.parent?.presentationController?.containerView?.isHidden = hidden
    }
}
