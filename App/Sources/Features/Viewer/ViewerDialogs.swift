import SwiftUI
import UIKit

/// The dialogs of an open game. They come from whichever view is in front (`active`): the ask screen, the rulebook, or the
/// answer sheet over it.
struct ViewerDialogs: ViewModifier {
    @Bindable var presentation: ViewerPresentation
    var model: ViewerModel
    var active: Bool
    @Environment(LibraryModel.self) private var library: LibraryModel?

    private var gameID: String? { model.place?.gameID }

    func body(content: Content) -> some View {
        content
            .sheet(isPresented: active ? $presentation.settings : .constant(false)) {
                SettingsSheet { presentation.settings = false }.themed()
            }
            .sheet(isPresented: active ? $presentation.answerDetails : .constant(false)) {
                AnswerDetailsView(reports: model.answerDetails?.evidence ?? [], route: model.routeLabel,
                                  onCopy: { UIPasteboard.general.string = model.answerDetails?.json },
                                  onDone: { presentation.answerDetails = false })
                    .themed()
            }
            .sheet(isPresented: active ? $presentation.questions : .constant(false)) {
                if let gameID, let library {
                    PastQuestionsView(content: PastQuestionsContent(library.sessions.log(gameID), current: model.session.answer?.id),
                                      onSelect: { id in
                                          presentation.questions = false
                                          library.showAnswer(id, in: gameID)
                                      },
                                      onClose: { presentation.questions = false })
                        .presentationDetents([.medium, .large])
                        .themed()
                }
            }
            .gameSettingsSheet(isPresented: active ? $presentation.gameSettings : .constant(false), gameID: gameID, library: library)
            .addBooksSheets(library, active: active)
    }
}

extension View {
    func viewerDialogs(model: ViewerModel, active: Bool) -> some View {
        modifier(ViewerDialogs(presentation: model.presentation, model: model, active: active))
    }

    /// Add a Game and the review of picked PDFs, from the view in front.
    @ViewBuilder func addBooksSheets(_ library: LibraryModel?, active: Bool) -> some View {
        if let library { addGameSheet(library, active: active).addRulebooksSheet(library, active: active) } else { self }
    }
}
