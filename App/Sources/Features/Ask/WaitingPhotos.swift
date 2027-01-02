import SwiftUI
import AckshuallyCore

/// The photos that go with the next question, each with its ✕ (not while it listens: `isLocked`).
struct WaitingPhotos: View {
    @Binding var photos: [QuestionPhoto]
    var isLocked = false
    @Environment(\.theme) private var theme
    @ScaledMetric(relativeTo: .body) private var side = 64.0

    var body: some View {
        HStack(spacing: theme.spacing.m) {
            ForEach(photos) { photo in
                QuestionPhotoView(photos: [photo], onRemove: isLocked ? nil : { photos.removeAll { $0.id == photo.id } })
                    .frame(maxWidth: side)
                    .transition(.scale.combined(with: .opacity))
            }
        }
    }
}

#Preview { WaitingPhotos(photos: .constant(Fixtures.photos)).padding().themed() }
