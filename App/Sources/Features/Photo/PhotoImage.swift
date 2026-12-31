import SwiftUI
import AckshuallyCore

/// A question's photo as a picture. An earlier question's is read, or downloaded, when shown; until then, nothing.
struct PhotoImage: View {
    var photo: QuestionPhoto
    var contentMode = ContentMode.fit
    @State private var image: UIImage?
    @Environment(\.dependencies) private var dependencies

    var body: some View {
        ZStack {
            if let image { Image(uiImage: image).resizable().aspectRatio(contentMode: contentMode) }
        }
        .task(id: photo.id) { image = await load() }
    }

    private func load() async -> UIImage? {
        let jpeg = if let jpeg = photo.jpeg { jpeg } else { await dependencies.photos.jpeg(photo.id) }
        return await jpeg.flatMap(UIImage.init(data:))?.byPreparingForDisplay()
    }
}

#Preview { PhotoImage(photo: Fixtures.photo).padding().themed() }
