import SwiftUI

/// A question's photo, whole.
struct PhotoPage: View {
    var image: UIImage
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Image(uiImage: image).resizable().scaledToFit()
                .accessibilityLabel(Text("Your photo"))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.black, ignoresSafeAreaEdges: .all)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(role: .close) { dismiss() }.accessibilityIdentifier("closePhoto")
                    }
                }
                .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        }
        .preferredColorScheme(.dark)
    }
}

#Preview { PhotoPage(image: UIImage(data: Fixtures.photo.jpeg!)!).themed() }
