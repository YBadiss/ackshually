import Foundation
import Observation

/// Which viewer dialogs are up (Settings when a credential is needed or rejected, Answer Details, the session's
/// Questions). Owned by
/// the game's `ViewerModel`. A presenter that already shows the
/// answer sheet can't present again, so the dialogs attach to whichever view is frontmost:
/// the root, or the answer sheet while it is up (`answerSheetPresented`).
@MainActor
@Observable
final class ViewerPresentation {
    var settings = false
    /// ⋯ → Answer Details (evidence match status, Copy JSON).
    var answerDetails = false
    /// ⋯ → Questions (S12): the session's questions.
    var questions = false
    /// Set by the viewer layout while the compact answer sheet is presented.
    var answerSheetPresented = false
    /// The viewer is no longer on top of the stack (popped, #69): its answer sheet shows nothing while the system
    /// dismisses it. A popped view is no longer updated, so its `.sheet` binding doesn't change, and UIKit only
    /// dismisses a presentation once the pop transition has finished: without this the sheet stayed up after Back.
    var sheetLeaving = false
}
