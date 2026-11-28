import SwiftUI
import UIKit
import Observation

struct ViewerDialogs: ViewModifier {
    @Bindable var presentation: ViewerPresentation
    var model: ViewerModel
    var active: Bool
    @Environment(LibraryModel.self) private var library: LibraryModel?

    func body(content: Content) -> some View {
        content
            .sheet(isPresented: active ? $presentation.settings : .constant(false)) {
                SettingsSheet { presentation.settings = false }
                    .themed()
            }
            .sheet(isPresented: active ? $presentation.answerDetails : .constant(false)) {
                AnswerDetailsView(reports: model.answerDetails?.evidence ?? [], route: model.routeLabel,
                                  onCopy: { UIPasteboard.general.string = model.answerDetails?.json },
                                  onDone: { presentation.answerDetails = false })
                    .themed()
            }
            // ⋯ → Questions (S12): tap one to show its answer; End Session goes back to the game page.
            .sheet(isPresented: active ? $presentation.questions : .constant(false)) {
                if case .session(let gameID, let id)? = model.route, let library, let session = library.sessions.session(gameID, id) {
                    SessionQuestionsSheet(
                        content: SessionQuestionsContent(session, current: model.session.answer?.id),
                        onSelect: { turn in
                            presentation.questions = false
                            if let t = session.turn(turn) { model.show(t) }
                        },
                        onEnd: {
                            presentation.questions = false
                            library.endSession(gameID, id)
                        },
                        onClose: { presentation.questions = false })
                        .presentationDetents([.medium, .large])
                        .themed()
                }
            }
    }
}

extension View {
    func viewerDialogs(model: ViewerModel, active: Bool) -> some View {
        modifier(ViewerDialogs(presentation: model.presentation, model: model, active: active))
    }
}
