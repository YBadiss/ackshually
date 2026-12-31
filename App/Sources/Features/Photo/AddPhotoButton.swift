import SwiftUI
import PhotosUI
import AckshuallyCore

/// Adds photos to the question, as many as it can have: takes one or picks some. `opensCamera`: a tap goes straight to the camera and holding it
/// offers the choice (Game Night). Without a camera, a tap picks.
struct AddPhotoButton<Name: View>: View {
    @Binding var photos: [QuestionPhoto]
    var opensCamera = false
    @ViewBuilder var label: Name
    @State private var takes = false
    @State private var picks = false
    @State private var picked: [PhotosPickerItem] = []

    private var room: Int { QuestionPhoto.most - photos.count }

    var body: some View {
        button
            .disabled(room <= 0)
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
            .photosPicker(isPresented: $picks, selection: $picked, maxSelectionCount: max(room, 1), selectionBehavior: .ordered, matching: .images)
            .onChange(of: picked) { _, items in
                guard !items.isEmpty else { return }
                picked = []
                Task {
                    for item in items {
                        let data = try? await item.loadTransferable(type: Data.self)
                        await add { data }
                    }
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
        if let photo { photos.add(photo) }
    }
}

#Preview {
    @Previewable @State var photos: [QuestionPhoto] = []
    VStack(spacing: 24) {
        AddPhotoButton(photos: $photos) { Image(systemName: "camera") }
        AddPhotoButton(photos: $photos, opensCamera: true) { Label("Add a Photo", systemImage: "camera") }
    }
    .padding().themed()
}
