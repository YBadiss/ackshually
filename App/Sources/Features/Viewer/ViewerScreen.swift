import SwiftUI

/// The viewer, pushed above a game's page (S12; Back returns to it) or from a launch argument: navigation bar with
/// the title menu and the ⋯ menu, the adaptive viewer, and the viewer's dialogs. Owns no answer logic; that's the
/// session's `ViewerModel`. Glue: a session's title, End and Resume go through
/// `LibraryModel` from the environment.
struct ViewerScreen: View {
    var model: ViewerModel?
    var voice: AskController
    /// The whole window, measured by the root stack (outside the answer column, so opening it can't
    /// flip the layout).
    var windowSize: CGSize
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @Environment(\.dependencies) private var dependencies

    var body: some View {
        if let model {
            LoadedViewerScreen(model: model, voice: voice, windowSize: windowSize, info: info(for: model), cover: cover(for: model),
                               onEnd: { act(model) { library?.endSession($0, $1) } },
                               onResume: { act(model) { library?.resumeSession($0, $1) } },
                               onRenameGame: { name in if let id = model.route?.gameID { library?.renameGame(id, to: name) } })
                // Dictation listens in the session's language (Game Night: the app's) for the game's words. The glossary arrives with the
                // game's first answers, so it's asked again after each one until the server has it.
                .task(id: "\(model.session.rulebook.signature) \(model.session.turns.count) \(model.isGameNight)") {
                    guard let library else { return }
                    voice.speech.context = await library.speechContext(for: model)
                }
        } else {
            // Not reached: a session or file is only pushed once its viewer exists, and deleting a game pops its
            // routes (#47: no "Rulebook Removed" or blank waiting viewer to land on).
            Color.clear
                .navigationBarTitleDisplayMode(.inline)
                .viewerChrome()
        }
    }

    private func info(for model: ViewerModel) -> ViewerSessionInfo? {
        guard case .session(let gameID, let id)? = model.route, let library, let game = library.game(gameID),
              let session = library.sessions.session(gameID, id) else { return nil }
        return ViewerSessionInfo(game: game, session: session, log: library.sessions.log(gameID))
    }

    private func cover(for model: ViewerModel) -> UIImage? {
        model.session.rulebook.fileNames.last.flatMap { library?.covers[$0] }
    }

    private func act(_ model: ViewerModel, _ f: (String, UUID) -> Void) {
        if case .session(let gameID, let id)? = model.route { f(gameID, id) }
    }
}

private struct LoadedViewerScreen: View {
    var model: ViewerModel
    var voice: AskController
    var windowSize: CGSize
    /// nil for a file outside the library: a plain title, no session items.
    var info: ViewerSessionInfo?
    /// The session's top cover: Game Night takes its colour.
    var cover: UIImage?
    var onEnd: () -> Void
    var onResume: () -> Void
    var onRenameGame: (String) -> Void
    @Environment(\.dependencies) private var dependencies
    @State private var confirmingResume = false
    @State private var renaming = false
    @State private var newName = ""

    var body: some View {
        content
            .navigationTitle(info?.gameTitle ?? model.rulebook.title)
            .navigationSubtitle(info?.subtitle ?? "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarTitleMenu { titleMenu }
            .toolbar {
                // One place to switch, both ways.
                if info?.isOngoing == true {
                    ToolbarItem(placement: .topBarTrailing) {
                        if model.isGameNight {
                            Button("Rulebook", systemImage: "book") { model.closeGameNight() }
                                .accessibilityIdentifier("closeGameNight")
                        } else {
                            Button("Game Night", systemImage: "mic") { model.openGameNight() }
                                .accessibilityIdentifier("openGameNight")
                        }
                    }
                }
                ViewerMenu(hasAnswer: model.session.answer != nil, answerShown: model.sheetVisible, isDemo: model.showsDemoNote,
                           isSession: info != nil, canEnd: info?.isOngoing == true, canResume: info?.isOngoing == false,
                           onShowAnswer: { withAnimation(.snappy) { model.showSheet() } },
                           onDetails: { model.presentation.answerDetails = true },
                           onQuestions: { model.presentation.questions = true },
                           onEnd: onEnd, onResume: resume)
            }
            .viewerDialogs(model: model, active: !model.presentation.answerSheetPresented)
            .confirmationDialog(resumeTitle, isPresented: $confirmingResume, titleVisibility: .visible) {
                Button("End and Resume", action: onResume)
                    .accessibilityIdentifier("confirmResume")
            } message: {
                Text("A game has one session at a time. The other one (\(info?.otherOngoing?.day ?? "")) moves to Past Sessions.",
                     comment: "Viewer dialog before resuming a past session; when the other ongoing session was played (“Tonight”)")
            }
            .alert("Rename Game", isPresented: $renaming) {
                TextField("Name", text: $newName)
                Button("Rename") { onRenameGame(newName) }
                Button(role: .cancel) {}
            }
    }

    @ViewBuilder private var content: some View {
        if model.isGameNight {
            GameNightScreen(viewer: model, ear: voice.speech,
                            voice: ServerVoice(lines: dependencies.speech, settings: dependencies.settings), settings: dependencies.settings, cover: cover)
        } else {
            AdaptiveViewerLayout(model: model, voice: voice, document: model.rulebook.pdf, windowSize: windowSize,
                                 onResume: info.map { _ in resume })
                .viewerChrome()
        }
    }

    /// The title menu (#37): Go to Book with several books in play, Rename Game… for a library game.
    @ViewBuilder private var titleMenu: some View {
        let contents = model.rulebook.contents
        if contents.isJoined {
            Section("Go to Book") {
                ForEach(Array(contents.parts.enumerated()), id: \.element.firstPage) { i, part in
                    Button { model.showBook(i) } label: {
                        Text(part.title)
                        Text("\(part.pageCount) pages", comment: "Viewer title menu: a book's page count")
                    }
                }
            }
        }
        if let info {
            Button("Rename Game…", systemImage: "pencil") {
                newName = info.gameTitle
                renaming = true
            }
        }
    }

    private var resumeTitle: LocalizedStringKey { "End the Other Session?" }

    /// Resume Session: asks first when it would end the game's other ongoing session.
    private func resume() {
        if info?.otherOngoing != nil { confirmingResume = true } else { onResume() }
    }
}

#Preview { NavigationStack { ViewerScreen(model: Fixtures.model(), voice: AskController(), windowSize: CGSize(width: 402, height: 874)) }.themed() }
#Preview("Idle") { NavigationStack { ViewerScreen(model: Fixtures.model(.idle), voice: AskController(), windowSize: CGSize(width: 402, height: 874)) }.themed() }
#Preview("Two books") {
    NavigationStack {
        ViewerScreen(model: Fixtures.setModel(card: 1), voice: AskController(), windowSize: CGSize(width: 402, height: 874))
    }
    .themed()
}
#Preview("Dark") {
    NavigationStack { ViewerScreen(model: Fixtures.model(), voice: AskController(), windowSize: CGSize(width: 402, height: 874)) }
        .themed().preferredColorScheme(.dark)
}
