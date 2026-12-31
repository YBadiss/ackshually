import SwiftUI
import AckshuallyCore

/// A question's photos, whole; a swipe goes to the next.
struct PhotoPage: View {
    var photos: [QuestionPhoto]
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            TabView {
                ForEach(photos) { photo in
                    PhotoImage(photo: photo).accessibilityElement().accessibilityLabel(Text("Your photo")).accessibilityAddTraits(.isImage)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: photos.count > 1 ? .always : .never))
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

#Preview { PhotoPage(photos: Fixtures.photos).themed() }
