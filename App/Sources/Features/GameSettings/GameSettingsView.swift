import SwiftUI
import AckshuallyCore

/// A game's settings: the add-ons on the table and the language first, since they change from one evening to the next;
/// then its rulebooks, its name, and deleting it.
struct GameSettingsView: View {
    var content: GameSettingsContent
    /// nil in previews.
    var export: GameExport?
    /// First pages by file name; `loadCover` renders a missing one (file name, pixel width, scale).
    var covers: [String: UIImage] = [:]
    var loadCover: (String, Int, CGFloat) async -> Void = { _, _, _ in }
    var actions: GameSettingsActions
    var onClose: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.displayScale) private var displayScale
    @State private var renaming: Renaming?
    @State private var newName = ""
    @State private var isConfirmingDelete = false

    private enum Renaming: Equatable {
        case game
        case book(String)
    }

    private var coverPixelWidth: Int { Int(theme.size.coverWidth * displayScale) }

    var body: some View {
        NavigationStack {
            List {
                Group {
                    if !content.addOns.isEmpty { playing }
                    if content.hasLanguages { language }
                    rulebooks
                    game
                }
                .listRowBackground(theme.colors.card)
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
            .navigationTitle("Game Settings")
            .navigationSubtitle(content.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close, action: onClose).accessibilityIdentifier("closeGameSettings")
                }
            }
        }
        .confirmationDialog("Delete \(content.title)?", isPresented: $isConfirmingDelete, titleVisibility: .visible) {
            Button("Delete Game", role: .destructive, action: actions.deleteGame).accessibilityIdentifier("confirmDeleteGame")
        } message: {
            Text("Its rulebooks and your questions go too.")
        }
        .alert(renaming == .game ? "Rename Game" : "Rename Rulebook", item: $renaming) { target in
            TextField("Name", text: $newName)
            Button("Rename") { rename(target) }
            Button(role: .cancel) {}
        }
        .accessibilityIdentifier("gameSettingsSheet")
    }

    // MARK: Sections

    private var playing: some View {
        Section {
            ForEach(content.addOns) { book in
                Toggle(book.title, isOn: Binding { book.inPlay } set: { _ in actions.toggle(book.fileName) })
                    .accessibilityIdentifier("addOn-\(book.fileName)")
            }
        } header: {
            Text("Playing with")
        } footer: {
            Text("Counts from your next question.")
        }
    }

    private var language: some View {
        Section {
            Picker("Language", selection: Binding { content.language ?? content.languages.first ?? "" } set: { actions.setLanguage($0) }) {
                ForEach(content.languages, id: \.self) { Text(LanguageDisplay.label($0)).tag($0) }
            }
            .accessibilityIdentifier("playLanguage")
        } footer: {
            Text("Which rulebooks the answers come from.")
        }
    }

    private var rulebooks: some View {
        Section("Rulebooks") {
            ForEach(content.books) { book in
                GameBookRow(book: book, cover: covers[book.fileName]) { menu(for: book) }
                    .task(id: coverPixelWidth) { await loadCover(book.fileName, coverPixelWidth, displayScale) }
            }
            Button("Add a Rulebook", systemImage: "plus", action: actions.addBook)
                .accessibilityIdentifier("addBook")
        }
    }

    private var game: some View {
        Section {
            Button("Rename Game…", systemImage: "pencil") { start(.game, from: content.title) }
                .accessibilityIdentifier("renameGame")
            if let export {
                ShareLink(item: export, preview: SharePreview(export.fileName)) { Label("Export Game", systemImage: "square.and.arrow.up") }
                    .accessibilityIdentifier("exportGame")
            }
            Button("Delete Game", systemImage: "trash", role: .destructive) { isConfirmingDelete = true }
                .foregroundStyle(theme.colors.destructive)
                .accessibilityIdentifier("deleteGame")
        }
    }

    // MARK: A book's menu

    @ViewBuilder private func menu(for book: GameSettingsContent.Book) -> some View {
        if book.role == .addOn {
            Button("Make Core", systemImage: "books.vertical") { actions.setRole(book.fileName, .core) }
        } else if !book.isLastCore {
            Button("Make Add-on", systemImage: "puzzlepiece.extension") { actions.setRole(book.fileName, .addOn) }
        }
        Button("Rename…", systemImage: "pencil") { start(.book(book.fileName), from: book.title) }
        BookLanguageMenu(language: book.language) { actions.setBookLanguage(book.fileName, $0) }
        switch book.removal {
        case .none: EmptyView()
        case .undoable: Button("Remove", systemImage: "trash", role: .destructive) { actions.removeBook(book.fileName) }
        case .asksToDeleteGame: Button("Remove", systemImage: "trash", role: .destructive) { isConfirmingDelete = true }
        }
    }

    private func start(_ target: Renaming, from current: String) {
        newName = current
        renaming = target
    }

    private func rename(_ target: Renaming) {
        switch target {
        case .game: actions.renameGame(newName)
        case .book(let file): actions.renameBook(file, newName)
        }
    }
}

#Preview("Add-ons") { GameFixtures.settings(GameFixtures.withAddOns) }
#Preview("Two languages") { GameFixtures.settings(GameFixtures.twoLanguages) }
#Preview("One book") { GameFixtures.settings(GameFixtures.oneBook) }
#Preview("Dark") { GameFixtures.settings(GameFixtures.withAddOns).preferredColorScheme(.dark) }
#Preview("AX5") { GameFixtures.settings(GameFixtures.withAddOns).dynamicTypeSize(.accessibility5) }
#Preview("French") { GameFixtures.settings(GameFixtures.twoLanguages).previewInFrench() }
