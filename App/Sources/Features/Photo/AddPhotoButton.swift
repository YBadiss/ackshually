import SwiftUI
import PhotosUI
import AckshuallyCore

/// Adds a photo to the question: takes one or picks one. `opensCamera`: a tap goes straight to the camera and holding it
/// offers the choice (Game Night). Without a camera, a tap picks.
struct AddPhotoButton<Name: View>: View {
    var opensCamera = false
    var onAdd: (QuestionPhoto) -> Void
    @ViewBuilder var label: Name
    @State private var takes = false
    @State private var picks = false
    @State private var picked: PhotosPickerItem?

    var body: some View {
        button
            .accessibilityLabel(Text("Add a Photo"))
            .accessibilityIdentifier("addPhoto")
            .fullScreenCover(isPresented: $takes) {
                CameraPicker { image in
                    takes = false
                    guard let image else { return }
                    Task { await add { image.jpegData(compressionQuality: 0.95) } }
                }
                .ignoresSafeArea()
            }
            .photosPicker(isPresented: $picks, selection: $picked, matching: .images)
            .onChange(of: picked) { _, item in
                guard let item else { return }
                picked = nil
                Task {
                    let data = try? await item.loadTransferable(type: Data.self)
                    await add { data }
                }
            }
    }

    @ViewBuilder private var button: some View {
        if !CameraPicker.isSupported {
            Button { picks = true } label: { label }
        } else if opensCamera {
            Menu { choices } label: { label } primaryAction: { takes = true }
        } else {
            Menu { choices } label: { label }
        }
    }

    @ViewBuilder private var choices: some View {
        Button("Take a Photo", systemImage: "camera") { takes = true }
        Button("Choose a Photo", systemImage: "photo.on.rectangle") { picks = true }
    }

    private func add(_ picture: @escaping @Sendable () -> Data?) async {
        let photo = await Task.detached(priority: .userInitiated) { picture().flatMap(QuestionPhoto.init(reducing:)) }.value
        if let photo { onAdd(photo) }
    }
}

#Preview {
    VStack(spacing: 24) {
        AddPhotoButton { _ in } label: { Image(systemName: "camera") }
        AddPhotoButton(opensCamera: true) { _ in } label: { Label("Add a Photo", systemImage: "camera") }
    }
    .padding().themed()
}
