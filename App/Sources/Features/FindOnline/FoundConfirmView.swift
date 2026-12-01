import SwiftUI
import AckshuallyCore

/// S15 · Find Online, step 4: the processed books under one game, before anything is in My Games. Each book: its cover,
/// title, the start of its first page and where it's from, and a Core / Add-on menu (S14's row). When a game in My
/// Games matched, Add to it or Create a new game. What failed is said on top. The title and subtitle say what happens
/// ("Root · Adding 2 books", "Woodland Court · New game · 3 books"); the one action is the system checkmark (VoiceOver:
/// "Create Root", "Add 2 Books to Root"); then the sheet closes on the game's page.
struct FoundConfirmView: View {
    var content: FoundConfirmContent
    var covers: [String: UIImage]
    var loadCover: (_ fileName: String, _ pixelWidth: Int, _ scale: CGFloat) async -> Void
    var actions: FoundConfirmActions
    @Environment(\.theme) private var theme
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        NavigationStack {
            List {
                if let note = content.failureNote {
                    Section {
                        Label(note, systemImage: "exclamationmark.triangle.fill")
                            .font(theme.font.rowValue)
                            .foregroundStyle(theme.colors.label)
                            .accessibilityIdentifier("confirmFailures")
                    }
                    .listRowBackground(theme.colors.card)
                }
                if let existing = content.existingTitle {
                    Section {
                        Picker("Where", selection: Binding(get: { content.stage.createsNew }, set: actions.setCreatesNew)) {
                            Text("Add to \(existing)").tag(false)
                            Text("Create New Game").tag(true)
                        }
                        .pickerStyle(.segmented)
                        .accessibilityIdentifier("confirmTarget")
                    }
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets())
                }
                Section {
                    ForEach(content.books) { book in
                        ReviewBookRow(book: book, cover: covers[book.fileName], role: book.role, isLastCore: content.isLastCore(book.fileName),
                                      onSetRole: { actions.setRole(book.fileName, $0) })
                            .task(id: pixelWidth) { await loadCover(book.fileName, pixelWidth, displayScale) }
                    }
                } header: {
                    ReviewGroupHeader(name: content.title, badge: content.badge, onRename: nil)
                }
                .listRowBackground(theme.colors.card)
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
            .navigationTitle(content.title)
            .navigationSubtitle(content.subtitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .cancel, action: actions.cancel)
                        .accessibilityIdentifier("confirmCancel")
                }
                // The system confirm (checkmark); the title and subtitle say what it creates or adds.
                ToolbarItem(placement: .confirmationAction) {
                    Button(role: .confirm, action: actions.confirm)
                        .accessibilityLabel(content.confirmLabel)
                        .accessibilityIdentifier("confirmFound")
                }
            }
        }
        .accessibilityIdentifier("foundConfirm")
    }

    /// Thumbnails rendered a bit wider than shown so small text-size changes reuse them (as in S14).
    private var pixelWidth: Int {
        let px = theme.size.coverWidth * displayScale
        return Int((px / 64).rounded(.up) * 64)
    }
}

#Preview("New game") {
    FoundConfirmView(content: FindOnlineFixtures.confirmNew, covers: [:], loadCover: { _, _, _ in }, actions: .none).themed()
}
#Preview("Add to a game, one failed") {
    FoundConfirmView(content: FindOnlineFixtures.confirmExisting, covers: [:], loadCover: { _, _, _ in }, actions: .none).themed()
}
#Preview("AX5") {
    FoundConfirmView(content: FindOnlineFixtures.confirmExisting, covers: [:], loadCover: { _, _, _ in }, actions: .none)
        .themed().dynamicTypeSize(.accessibility5)
}
#Preview("Dark") {
    FoundConfirmView(content: FindOnlineFixtures.confirmNew, covers: [:], loadCover: { _, _, _ in }, actions: .none)
        .themed().preferredColorScheme(.dark)
}
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    FoundConfirmView(content: FindOnlineFixtures.confirmExisting, covers: [:], loadCover: { _, _, _ in }, actions: .none).themed()
}
#Preview("Landscape", traits: .landscapeLeft) {
    FoundConfirmView(content: FindOnlineFixtures.confirmNew, covers: [:], loadCover: { _, _, _ in }, actions: .none).themed()
}
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    FoundConfirmView(content: FindOnlineFixtures.confirmExisting, covers: [:], loadCover: { _, _, _ in }, actions: .none)
        .themed().environment(\.horizontalSizeClass, .regular)
}
