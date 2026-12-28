import SwiftUI
import AckshuallyCore

/// S13 · Game page, pushed from My Games (Back and the edge swipe return): Continue the ongoing session (or End it),
/// New Session (the books as a checklist, managed on the same rows, then Let's Play), Good Answers (the 👍 ones)
/// and Past Sessions. Swipe a book → Remove (undoable; the game's only book asks "Delete <game>?" first), long-press
/// → Make Core / Make Add-on, Rename; ＋ Add Rulebooks under the list (S14). Let's Play while a session is ongoing
/// asks first in an action sheet. The title menu renames the game; ⋯ exports it (S11).
/// S13 · Game page, pushed from My Games (Back and the edge swipe return). While a session is ongoing, a hero on
/// top: its books as a pile of covers, Continue and End. New Session: the books as a sideways row of covers (tap an
/// add-on to tick it; long-press → Make Core / Make Add-on, Rename…, Remove), ＋ Add (S14), then Let's Play. Then
/// Good Answers (the 👍 ones) and Past Sessions (each with its language's flag, #102). A game with books in several
/// languages asks for the language above the books; a cover's menu sets its language. Removing a book is undoable; the game's only book asks "Delete
/// <game>?" first. Let's Play while a session is ongoing asks first in an action sheet. The title menu renames the
/// game; the share button exports it (S11).
struct GamePageView: View {
    var content: GamePageContent
    var actions: GamePageActions
    /// ⋯ → Export Game (nil in previews).
    var export: GameExport? = nil
    /// Rendered first pages, by file name; `loadCover` renders a missing one (file name, pixel width, scale).
    var covers: [String: UIImage] = [:]
    var loadCover: (String, Int, CGFloat) async -> Void = { _, _, _ in }
    @Environment(\.theme) private var theme
    @Environment(\.displayScale) private var displayScale
    @State private var renaming: Renaming?
    @State private var newName = ""
    @State private var confirmingDeleteGame = false

    /// What the rename alert renames.
    private enum Renaming: Equatable {
        case game
        case book(String)
    }

    /// Covers are rendered at the pile's width (the largest they are shown), a bit over so text-size changes reuse them.
    private var coverPixelWidth: Int { Int(max(theme.size.pileCoverWidth, theme.size.tileCoverWidth) * displayScale * 1.2) }

    var body: some View {
        ScrollView {
            VStack(spacing: theme.spacing.xxl) {
                if let ongoing = content.ongoing {
                    SessionHero(session: ongoing, covers: ongoing.pileBooks.map { covers[$0] }, isOpening: content.isOpening,
                                onContinue: actions.continueSession, onEnd: actions.endSession)
                }
                VStack(spacing: theme.spacing.xxl) {
                    if !content.toTry.isEmpty {
                        StarterQuestions(questions: content.toTry, isOpening: content.isOpening, onAsk: actions.ask)
                    }
                    newSession
                    goodAnswers
                    pastSessions
                }
                .frame(maxWidth: theme.layout.pageMaxWidth)
                .padding(.top, content.ongoing == nil ? theme.spacing.l : 0)
                .padding(.bottom, theme.spacing.xxl)
            }
            .frame(maxWidth: .infinity)
        }
        .background(theme.colors.groupedBackground)
        .navigationTitle(content.gameTitle)
        .navigationBarTitleDisplayMode(.inline)
        // White title and buttons over the hero's backdrop.
        .toolbarColorScheme(content.ongoing == nil ? nil : .dark, for: .navigationBar)
        .toolbarTitleMenu {
            Button("Rename Game…", systemImage: "pencil") { startRenaming(.game, current: content.gameTitle) }
        }
        .toolbar { toolbar }
        .task(id: TaskKey(files: content.books.map(\.fileName), pixelWidth: coverPixelWidth)) {
            for b in content.books { await loadCover(b.fileName, coverPixelWidth, displayScale) }
        }
        .confirmationDialog("Delete \(content.gameTitle)?", isPresented: $confirmingDeleteGame, titleVisibility: .visible) {
            Button("Delete Game", role: .destructive, action: actions.deleteGame)
                .accessibilityIdentifier("confirmDeleteGame")
        } message: {
            Text("It's this game's only rulebook: the game and its sessions go too.")
        }
        .alert(renameTitle, item: $renaming) { target in
            TextField("Name", text: $newName)
            Button("Rename") { rename(target) }
            Button(role: .cancel) {}
        }
        .accessibilityIdentifier("gamePage")
    }

    private struct TaskKey: Equatable {
        var files: [String]
        var pixelWidth: Int
    }

    private var newSession: some View {
        NewSessionSection(books: content.books, languages: content.languages, language: content.language, onLanguage: actions.setLanguage,
                          covers: covers, startTitle: content.startTitle,
                          isOpening: content.isOpening, startConfirmation: startConfirmation,
                          onToggle: actions.toggle, onStart: actions.startSession, onAdd: actions.addBooks, onScan: actions.scanPages,
                          onSearchWeb: actions.searchWeb, onPasteLink: actions.pasteLink) { book in
            bookMenu(book)
        }
    }

    @ViewBuilder private var goodAnswers: some View {
        if !content.goodAnswers.isEmpty {
            VStack(alignment: .leading, spacing: theme.spacing.m) {
                PageHeading("Good Answers").padding(.horizontal, theme.spacing.sheetMargin)
                GroupedSection(footer: "Your thumbs-ups, for when the argument comes back.") {
                    ForEach(content.goodAnswers) { a in
                        AnswerRow(verdict: a.verdict, question: a.question, detail: a.day) { actions.openAnswer(a) }
                            .accessibilityIdentifier("goodAnswer-\(a.turnID)")
                    }
                }
                .padding(.horizontal, theme.spacing.sheetMargin)
            }
        }
    }

    @ViewBuilder private var pastSessions: some View {
        if !content.past.isEmpty {
            VStack(alignment: .leading, spacing: theme.spacing.m) {
                PageHeading("Past Sessions").padding(.horizontal, theme.spacing.sheetMargin)
                GroupedSection {
                    ForEach(content.past) { s in
                        SessionRow(day: s.day, detail: s.detail, language: s.language) { actions.openSession(s.id) }
                            .accessibilityIdentifier("pastSession-\(s.id)")
                    }
                }
                .padding(.horizontal, theme.spacing.sheetMargin)
            }
        }
    }

    /// One ongoing session per game: Start asks first when it would end one.
    private var startConfirmation: (title: String, message: String)? {
        guard content.startEndsOngoing else { return nil }
        let n = content.ongoing?.questionCount ?? 0
        return (String(localized: "Start a New Session?", comment: "Game page: Let's Play while one is ongoing"),
                n == 0 ? String(localized: "It replaces the current one, with the books you ticked.", comment: "Game page dialog")
                    : String(localized: "The current one ends. Its \(n) questions stay in Past Sessions.", comment: "Game page dialog: the ongoing session's number of questions"))
    }

    /// A cover's long-press menu: Make Core / Make Add-on, Rename…, and Remove (a book goes at once, undoable; the
    /// only book asks first; the last core book of a game with add-ons has none).
    @ViewBuilder private func bookMenu(_ book: GamePageContent.Book) -> some View {
        if book.role == .addOn {
            Button("Make Core", systemImage: "books.vertical") { actions.setRole(book.fileName, .core) }
        } else if !book.isLastCore {
            Button("Make Add-on", systemImage: "puzzlepiece.extension") { actions.setRole(book.fileName, .addOn) }
        }
        Button("Rename…", systemImage: "pencil") { startRenaming(.book(book.fileName), current: book.title) }
        BookLanguageMenu(language: book.language) { actions.setBookLanguage(book.fileName, $0) }
        switch book.removal {
        case .none:
            EmptyView()
        case .undoable:
            Button("Remove", systemImage: "trash", role: .destructive) { actions.remove(book.fileName) }
        case .asksToDeleteGame:
            Button("Remove", systemImage: "trash", role: .destructive) { confirmingDeleteGame = true }
        }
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

    private var renameTitle: LocalizedStringKey {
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
#Preview("Six books, +2") { GamePageFixtures.page(GamePageFixtures.manyBooks).themed() }
#Preview("Two languages") { GamePageFixtures.page(GamePageFixtures.twoLanguages).themed() }
#Preview("Two languages, no session, AX5") {
    GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh).themed().dynamicTypeSize(.accessibility5)
}
#Preview("Two languages, small iPhone, dark", traits: .fixedLayout(width: 320, height: 568)) {
    GamePageFixtures.page(GamePageFixtures.twoLanguagesFresh).themed().preferredColorScheme(.dark)
}
#Preview("Chess") { GamePageFixtures.page(GamePageFixtures.chess).themed() }
#Preview("One book") { GamePageFixtures.page(GamePageFixtures.oneBook).themed() }
#Preview("Opening") { GamePageFixtures.page(GamePageFixtures.opening).themed() }
#Preview("AX5") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().dynamicTypeSize(.accessibility5) }
#Preview("AX5, no session") { GamePageFixtures.page(GamePageFixtures.fresh).themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().preferredColorScheme(.dark) }
#Preview("13 mini", traits: .fixedLayout(width: 375, height: 812)) { GamePageFixtures.page(GamePageFixtures.ongoing).themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    GamePageFixtures.page(GamePageFixtures.ongoing).themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("Landscape", traits: .landscapeLeft) { GamePageFixtures.page(GamePageFixtures.ongoing).themed() }
#Preview("Small iPhone, no session", traits: .fixedLayout(width: 320, height: 568)) {
    GamePageFixtures.page(GamePageFixtures.fresh).themed()
}
#Preview("French") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().previewInFrench() }
#Preview("French, AX5") { GamePageFixtures.page(GamePageFixtures.ongoing).themed().dynamicTypeSize(.accessibility5).previewInFrench() }
