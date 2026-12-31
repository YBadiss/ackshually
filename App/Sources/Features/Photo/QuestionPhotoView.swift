import SwiftUI
import AckshuallyCore

/// A question's photos, small and square: the first, and how many there are. A tap shows them whole.
/// `onRemove`: an ✕ on its corner, while it waits for its question.
struct QuestionPhotoView: View {
    var photos: [QuestionPhoto]
    var onRemove: (() -> Void)?
    @State private var isOpen = false
    @Environment(\.theme) private var theme

    var body: some View {
        Button { isOpen = true } label: {
            Rectangle().fill(theme.colors.fieldFill)
                .aspectRatio(1, contentMode: .fit)
                .overlay { if let first = photos.first { PhotoImage(photo: first, contentMode: .fill) } }
                .clipShape(.rect(cornerRadius: theme.radius.largeCover))
                .overlay(alignment: .bottomTrailing) { if photos.count > 1 { count } }
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(photos.count > 1 ? Text("Your \(photos.count) photos") : Text("Your photo"))
        .accessibilityIdentifier("questionPhoto")
        .overlay(alignment: .topTrailing) { if let onRemove { removeButton(onRemove) } }
        .fullScreenCover(isPresented: $isOpen) { PhotoPage(photos: photos) }
    }

    private var count: some View {
        Text(photos.count, format: .number)
            .font(.caption.bold())
            .foregroundStyle(.white)
            .padding(.horizontal, theme.spacing.s).padding(.vertical, theme.spacing.xxs)
            .background(.black.opacity(0.65), in: .capsule)
            .padding(theme.spacing.xxs)
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private func removeButton(_ remove: @escaping () -> Void) -> some View {
        Button(action: remove) {
            Label("Remove Photo", systemImage: "xmark.circle.fill")
                .labelStyle(.iconOnly)
                .font(.title2)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
                .symbolRenderingMode(.palette)
                .foregroundStyle(.white, .black.opacity(0.6))
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget, alignment: .topTrailing)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .padding(theme.spacing.xxs)
        .accessibilityIdentifier("removePhoto")
    }
}

#Preview {
    HStack(spacing: 24) {
        QuestionPhotoView(photos: [Fixtures.photo]).frame(width: 60)
        QuestionPhotoView(photos: Fixtures.photos).frame(width: 60)
        QuestionPhotoView(photos: [Fixtures.photo]) {}.frame(width: 90)
        QuestionPhotoView(photos: [QuestionPhoto(id: "missing")]).frame(width: 60)
    }
    .padding().themed()
}
#Preview("Dark") { QuestionPhotoView(photos: [Fixtures.photo]) {}.frame(width: 90).padding().themed().preferredColorScheme(.dark) }
