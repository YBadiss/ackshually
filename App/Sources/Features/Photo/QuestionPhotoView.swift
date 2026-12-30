import SwiftUI
import AckshuallyCore

/// A question's photo, small and square; a tap shows it whole. An earlier question's is read, or downloaded, when shown.
/// `onRemove`: an ✕ on its corner, while it waits for its question.
struct QuestionPhotoView: View {
    var photo: QuestionPhoto
    var onRemove: (() -> Void)?
    @State private var image: UIImage?
    @State private var isOpen = false
    @Environment(\.theme) private var theme
    @Environment(\.dependencies) private var dependencies

    var body: some View {
        Button { isOpen = true } label: {
            Rectangle().fill(theme.colors.fieldFill)
                .aspectRatio(1, contentMode: .fit)
                .overlay { if let image { Image(uiImage: image).resizable().scaledToFill() } }
                .clipShape(.rect(cornerRadius: theme.radius.largeCover))
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(image == nil)
        .accessibilityLabel(Text("Your photo"))
        .accessibilityIdentifier("questionPhoto")
        .overlay(alignment: .topTrailing) { if let onRemove { removeButton(onRemove) } }
        .task(id: photo.id) { image = await load() }
        .fullScreenCover(isPresented: $isOpen) { if let image { PhotoPage(image: image) } }
    }

    private func removeButton(_ remove: @escaping () -> Void) -> some View {
        Button(action: remove) {
            Label("Remove Photo", systemImage: "xmark.circle.fill")
                .labelStyle(.iconOnly)
                .font(.title2)
                .symbolRenderingMode(.palette)
                .foregroundStyle(.white, .black.opacity(0.6))
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget, alignment: .topTrailing)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(theme.spacing.xxs)
        .accessibilityIdentifier("removePhoto")
    }

    private func load() async -> UIImage? {
        let jpeg = if let jpeg = photo.jpeg { jpeg } else { await dependencies.photos.jpeg(photo.id) }
        return await jpeg.flatMap(UIImage.init(data:))?.byPreparingForDisplay()
    }
}

#Preview {
    HStack(spacing: 24) {
        QuestionPhotoView(photo: Fixtures.photo).frame(width: 60)
        QuestionPhotoView(photo: Fixtures.photo) {}.frame(width: 90)
        QuestionPhotoView(photo: QuestionPhoto(id: "missing")).frame(width: 60)
    }
    .padding().themed()
}
#Preview("Dark") { QuestionPhotoView(photo: Fixtures.photo) {}.frame(width: 90).padding().themed().preferredColorScheme(.dark) }
