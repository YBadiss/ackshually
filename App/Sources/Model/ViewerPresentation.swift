import Foundation
import Observation

/// Which dialogs are up over a game (Settings when a credential is needed or rejected, Answer Details, the questions
/// asked before, the game's settings). Owned by
/// the game's `ViewerModel`. A presenter that already shows the
/// answer sheet can't present again, so the dialogs attach to whichever view is frontmost:
/// the screen, or the answer sheet while it is up (`answerSheetPresented`).
@MainActor
@Observable
final class ViewerPresentation {
    var settings = false
    /// ⋯ → Answer Details (evidence match status, Copy JSON).
    var answerDetails = false
    /// The questions asked about the game.
    var questions = false
    /// The game's add-ons, language and books.
    var gameSettings = false
    /// Set by the viewer layout while the compact answer sheet is presented.
    var answerSheetPresented = false
    /// The viewer is no longer on top of the stack (popped, #69): its answer sheet shows nothing while the system
    /// dismisses it. A popped view is no longer updated, so its `.sheet` binding doesn't change, and UIKit only
    /// dismisses a presentation once the pop transition has finished: without this the sheet stayed up after Back.
    var sheetLeaving = false
}
