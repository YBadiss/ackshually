import SwiftUI
import AckshuallyCore

/// Game Night's photos for the next question, in a row that ends with the dashed tile that adds one (gone once there are
/// enough). `isLocked`: while they talk, the photos stay but can't change.
struct PhotoTray: View {
    @Binding var photos: [QuestionPhoto]
    var isLocked = false
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        HStack(spacing: theme.spacing.m) {
            ForEach(photos) { photo in
                tile(QuestionPhotoView(photos: [photo], onRemove: isLocked ? nil : { photos.removeAll { $0.id == photo.id } }))
                    .transition(.scale.combined(with: .opacity))
            }
            if !isLocked, photos.count < QuestionPhoto.most { tile(add) }
        }
        .animation(.snappy, value: photos)
    }

    private var add: some View {
        AddPhotoButton(photos: $photos, opensCamera: true) {
            RoundedRectangle(cornerRadius: theme.radius.largeCover)
                .strokeBorder(style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
                .opacity(0.6)
                .aspectRatio(1, contentMode: .fit)
                .overlay {
                    VStack(spacing: theme.spacing.xxs) {
                        Image(systemName: "camera").font(.title3)
                        if !typeSize.isAccessibilitySize { Text("Add", comment: "Game Night: the tile that adds a photo").font(.caption) }
                    }
                    .lineLimit(1).minimumScaleFactor(0.6)
                }
                .contentShape(.rect)
        }
        .tint(theme.colors.onCover)
    }

    /// As many as a question can have fit across the smallest iPhone.
    private func tile(_ view: some View) -> some View {
        view.containerRelativeFrame(.horizontal) { width, _ in min(width * 0.17, theme.size.photoTile) }
    }
}

#Preview {
    @Previewable @State var none: [QuestionPhoto] = []
    @Previewable @State var two = Fixtures.photos
    VStack(spacing: 30) {
        PhotoTray(photos: $none)
        PhotoTray(photos: $two)
        PhotoTray(photos: $two, isLocked: true)
    }
    .foregroundStyle(.white).padding().background(.brown).themed()
}
