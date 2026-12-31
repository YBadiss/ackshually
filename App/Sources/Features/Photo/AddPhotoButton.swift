import SwiftUI
import PhotosUI
import AckshuallyCore

/// Adds photos to the question, as many as it can have. A tap offers what iPhone apps offer everywhere: the camera, the photo
/// library, or a file.
struct AddPhotoButton<Name: View>: View {
    @Binding var photos: [QuestionPhoto]
    @ViewBuilder var label: Name
    @State private var takes = false
    @State private var picks = false
    @State private var browses = false
    @State private var picked: [PhotosPickerItem] = []

    private var room: Int { QuestionPhoto.most - photos.count }

    var body: some View {
        Menu {
            // Not on the Simulator.
            if CameraPicker.isSupported { Button("Take a Photo", systemImage: "camera") { takes = true } }
            Button("Choose a Photo", systemImage: "photo.on.rectangle") { picks = true }
            Button("Choose a File", systemImage: "folder") { browses = true }
        } label: { label }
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
            .fileImporter(isPresented: $browses, allowedContentTypes: [.image], allowsMultipleSelection: true) { result in
                guard case .success(let files) = result else { return }
                Task { for file in files where room > 0 { await add { Self.read(file) } } }
            }
    }

    /// A file from outside the app: only readable while we say we use it.
    nonisolated private static func read(_ file: URL) -> Data? {
        let isOurs = file.startAccessingSecurityScopedResource()
        defer { if isOurs { file.stopAccessingSecurityScopedResource() } }
        return try? Data(contentsOf: file)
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
        AddPhotoButton(photos: $photos) { Label("Add a Photo", systemImage: "camera") }
    }
    .padding().themed()
}
