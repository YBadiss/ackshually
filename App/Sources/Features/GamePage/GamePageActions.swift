import Foundation
import AckshuallyCore

/// What a game's page (S13) can ask for. Glue (`GamePageScreen`) forwards each to `LibraryModel`; previews and tests
/// pass `.none`.
struct GamePageActions {
    /// Continue: the ongoing session's viewer.
    var continueSession: () -> Void
    var endSession: () -> Void
    /// Let's Play (the page already asked when it ends the ongoing one).
    var startSession: () -> Void
    /// One of Chess's questions was tapped.
    var ask: (String) -> Void = { _ in }
    var openSession: (UUID) -> Void
    var openAnswer: (GamePageContent.GoodAnswer) -> Void
    var toggle: (String) -> Void
    var remove: (String) -> Void
    /// Remove on the game's only book, confirmed: the game goes.
    var deleteGame: () -> Void
    var setRole: (String, BookRole) -> Void
    var renameBook: (String, String) -> Void
    var renameGame: (String) -> Void
    var addBooks: () -> Void
    /// Scan Pages (#56); nil without a document camera.
    var scanPages: (() -> Void)? = nil
    /// Search the Web for this game's rules PDF.
    var searchWeb: () -> Void = {}
    /// Paste a Link to a PDF for this game.
    var pasteLink: () -> Void = {}
    /// The next session's language (#102).
    var setLanguage: (String) -> Void = { _ in }
    /// A book's language, set by hand (nil: unknown).
    var setBookLanguage: (String, String?) -> Void = { _, _ in }

    @MainActor static let none = GamePageActions(continueSession: {}, endSession: {}, startSession: {}, openSession: { _ in },
                                                 openAnswer: { _ in }, toggle: { _ in }, remove: { _ in }, deleteGame: {},
                                                 setRole: { _, _ in }, renameBook: { _, _ in }, renameGame: { _ in },
                                                 addBooks: {})
}
