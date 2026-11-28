import SwiftUI
import AckshuallyCore

/// S13 · Game page, pushed from My Games (Back and the edge swipe return): Continue the ongoing session (or End it),
/// New Session (the books as a checklist, managed on the same rows, then Start Session), Good Answers (the 👍 ones)
/// and Past Sessions. Swipe a book → Remove (undoable; the game's only book asks "Delete <game>?" first), long-press
/// → Make Core / Make Add-on, Rename; ＋ Add Rulebooks under the list (S14). Start Session while a session is ongoing
/// asks first in an action sheet. The title menu renames the game; ⋯ exports it (S11).
struct GamePageView: View {
    var content: GamePageContent
    var actions: GamePageActions
    /// ⋯ → Export Game (nil in previews).
    var export: GameExport? = nil
    @Environment(\.theme) private var theme
    @State private var renaming: Renaming?
    @State private var newName = ""
    @State private var confirmingDeleteGame = false
    @State private var confirmingStart = false

    /// What the rename alert renames.
    private enum Renaming: Equatable {
        case game
        case book(String)
    }

    var body: some View {
        List {
            if let ongoing = content.ongoing {
                Section("Continue") {
                    SessionRow(day: ongoing.day, detail: ongoing.detail, isOpening: content.isOpening, action: actions.continueSession)
                        .accessibilityIdentifier("continueSession")
                    Button("End Session", systemImage: "stop.circle", action: actions.endSession)
                        .accessibilityIdentifier("endSession")
                }
                .listRowBackground(theme.colors.card)
            }
            Section {
                ForEach(content.books) { row($0) }
                startRow
            } header: {
                Text("New Session")
            } footer: {
                if let footer = content.startFooter { Text(footer) }
            }
            .listRowBackground(theme.colors.card)
            Section {
                Button("Add Rulebooks", systemImage: "plus", action: actions.addBooks)
                    .accessibilityIdentifier("addBook")
            } footer: {
                Text("Add expansions, FAQs or errata. Long-press a book to rename it or make it core or an add-on.")
            }
            .listRowBackground(theme.colors.card)
            if !content.goodAnswers.isEmpty {
                Section {
                    ForEach(content.goodAnswers) { a in
                        AnswerRow(verdict: a.verdict, question: a.question, detail: a.day) { actions.openAnswer(a) }
                            .accessibilityIdentifier("goodAnswer-\(a.turnID)")
                    }
                } header: {
                    Text("Good Answers")
                } footer: {
                    Text("Answers you gave a thumbs up, from every session.")
                }
                .listRowBackground(theme.colors.card)
            }
            if !content.past.isEmpty {
                Section("Past Sessions") {
                    ForEach(content.past) { s in
                        SessionRow(day: s.day, detail: s.detail) { actions.openSession(s.id) }
                            .accessibilityIdentifier("pastSession-\(s.id)")
                    }
                }
                .listRowBackground(theme.colors.card)
            }
        }
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle(content.gameTitle)
        .navigationBarTitleDisplayMode(.inline)
        .toolbarTitleMenu {
            Button("Rename Game…", systemImage: "pencil") { startRenaming(.game, current: content.gameTitle) }
        }
        .toolbar { toolbar }
        .confirmationDialog("Delete \(content.gameTitle)?", isPresented: $confirmingDeleteGame, titleVisibility: .visible) {
            Button("Delete Game", role: .destructive, action: actions.deleteGame)
                .accessibilityIdentifier("confirmDeleteGame")
        } message: {
            Text("It's this game's only rulebook. The game, its PDF and its sessions are removed from this device.")
        }
        .alert(renameTitle, item: $renaming) { target in
            TextField("Name", text: $newName)
            Button("Rename") { rename(target) }
            Button("Cancel", role: .cancel) {}
        }
        .accessibilityIdentifier("gamePage")
    }

    @ToolbarContentBuilder private var toolbar: some ToolbarContent {
        if let export {
            ToolbarItem(placement: .primaryAction) {
                ShareLink(item: export, preview: SharePreview(export.fileName)) {
                    Label("Export Game", systemImage: "square.and.arrow.up")
                }
                .accessibilityIdentifier("exportGame")
            }
        }
    }

    @ViewBuilder private var startRow: some View {
        if content.isOpening, content.ongoing == nil {
            HStack {
                Text("Start Session").foregroundStyle(theme.colors.secondaryLabel)
                Spacer()
                ProgressView().accessibilityLabel("Opening the rulebooks")
            }
        } else {
            Button(action: start) {
                Label("Start Session", systemImage: "play.fill").fontWeight(.semibold)
            }
            .disabled(content.isOpening)
            .accessibilityIdentifier("startSession")
            // Ending something: an action sheet from the button, not an alert (HIG), like "Delete Root…?".
            .confirmationDialog(endOngoingTitle, isPresented: $confirmingStart, titleVisibility: .visible) {
                Button("End and Start New", action: actions.startSession)
                    .accessibilityIdentifier("confirmStartSession")
            } message: {
                Text(endOngoingMessage)
            }
        }
    }

    /// One ongoing session per game: Start asks first when it would end one.
    private func start() {
        if content.startEndsOngoing { confirmingStart = true } else { actions.startSession() }
    }

    private var endOngoingTitle: String { "End \(content.ongoing?.day ?? "This")'s Session?" }

    private var endOngoingMessage: String {
        let n = content.ongoing?.questionCount ?? 0
        return n == 0 ? "A game has one session at a time. The new one starts with the books ticked."
            : "Its \(n == 1 ? "question moves" : "\(n) questions move") to Past Sessions."
    }

    private func row(_ book: GamePageContent.Book) -> some View {
        BookRow(book: book) { actions.toggle(book.fileName) }
            // One red Remove for every row: a book goes at once (undoable); the only book asks first.
            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                switch book.removal {
                case .none:
                    EmptyView()
                case .undoable:
                    Button("Remove", systemImage: "trash", role: .destructive) { actions.remove(book.fileName) }
                        .tint(theme.colors.destructive)
                case .asksToDeleteGame:
                    Button("Remove", systemImage: "trash", role: .destructive) { confirmingDeleteGame = true }
                        .tint(theme.colors.destructive)
                }
            }
            .contextMenu {
                if book.role == .addOn {
                    Button("Make Core", systemImage: "books.vertical") { actions.setRole(book.fileName, .core) }
                } else if !book.isLastCore {
                    Button("Make Add-on", systemImage: "puzzlepiece.extension") { actions.setRole(book.fileName, .addOn) }
                }
                Button("Rename…", systemImage: "pencil") { startRenaming(.book(book.fileName), current: book.title) }
            }
    }

    private var renameTitle: String {
        renaming == .game ? "Rename Game" : "Rename Rulebook"
    }

    private func startRenaming(_ target: Renaming, current: String) {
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

#Preview("Ongoing, past") { GamePageFixtures.page(GamePageFixtures.ongoing).themed() }
#Preview("No sessions yet") { GamePageFixtures.page(GamePageFixtures.fresh).themed() }
#Preview("One book") { GamePageFixtures.page(GamePageFixtures.oneBook).themed() }
#Preview("Opening") { GamePageFixtures.page(GamePageFixtures.opening).themed() }
#Preview("AX5") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().preferredColorScheme(.dark) }
#Preview("13 mini", traits: .fixedLayout(width: 375, height: 812)) { GamePageFixtures.page(GamePageFixtures.ongoing).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    GamePageFixtures.page(GamePageFixtures.ongoing).themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("Landscape", traits: .landscapeLeft) { GamePageFixtures.page(GamePageFixtures.ongoing).themed() }
