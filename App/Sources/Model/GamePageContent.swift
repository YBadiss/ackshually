import Foundation
import AckshuallyCore

/// What a game's page (S13) shows: the ongoing session (Continue), the books as the next session's checklist
/// (New Session; managed on the same rows), the 👍 answers of every session (Good Answers) and the past sessions.
/// Built from the library index and the game's `SessionLog`; the leaf views render it.
struct GamePageContent: Equatable {
    /// What swipe → Remove does on a book (#29).
    enum Removal: Equatable {
        /// The last core book of a game with other books: no Remove.
        case none
        /// Goes at once; Undo on the bar (or shake) brings it back.
        case undoable
        /// The game's only book: "Delete <game>?" first, since the game goes with it.
        case asksToDeleteGame
    }

    struct Book: Identifiable, Equatable {
        var fileName: String
        var title: String
        var role: BookRole
        /// Core books always; add-ons when ticked for the next session.
        var inPlay: Bool
        /// The game's last core book can't be removed or made an add-on.
        var isLastCore: Bool
        /// The game's only book: removing it deletes the game (after asking).
        var isOnlyBook = false
        var id: String { fileName }

        var removal: Removal { isOnlyBook ? .asksToDeleteGame : isLastCore ? .none : .undoable }
    }

    /// A session row: "Tonight", "Riverfolk, Underworld · 6 questions".
    struct Session: Identifiable, Equatable {
        var id: UUID
        var day: String
        var detail: String
        var questionCount: Int
        /// PROTOTYPE (#71): the session's books (file names, core first) and its add-ons' titles; "Started tonight".
        var bookFiles: [String] = []
        var addOns: [String] = []
        var started = ""
        var questionText = ""

        init(id: UUID, day: String, detail: String, questionCount: Int) {
            self.id = id
            self.day = day
            self.detail = detail
            self.questionCount = questionCount
        }

        init(_ s: GameSession, now: Date = .now) {
            self.init(id: s.id, day: s.dayLabel(now: now), detail: s.detail, questionCount: s.turns.count)
            bookFiles = s.books.filter { $0.role == .core }.map(\.fileName) + s.books.filter { $0.role == .addOn }.map(\.fileName)
            addOns = s.addOnTitles
            let d = s.dayLabel(now: now)
            started = "Started " + (["Tonight", "Today", "Yesterday"].contains(d) ? d.lowercased() : d)
            questionText = s.questionCountText
        }
    }

    /// A 👍 answer: the verdict, then the question and the day.
    struct GoodAnswer: Identifiable, Equatable {
        var sessionID: UUID
        var turnID: UUID
        var verdict: String
        var question: String
        var day: String
        var id: UUID { turnID }
    }

    var gameTitle: String
    var core: [Book]
    var addOns: [Book]
    var ongoing: Session?
    var goodAnswers: [GoodAnswer] = []
    var past: [Session] = []
    /// Start Session (or Continue) was tapped and the books are being joined.
    var isOpening = false

    var books: [Book] { core + addOns }

    /// Under Start Session, for a game with add-ons (nil: nothing to choose).
    var startFooter: String? { addOns.isEmpty ? nil : "Core books are always in play. Tick the add-ons on the table tonight." }

    /// Start Session while one is ongoing: "End Tonight's Session?" first (one ongoing session per game).
    var startEndsOngoing: Bool { ongoing != nil }

    init(gameTitle: String, core: [Book], addOns: [Book], ongoing: Session? = nil, goodAnswers: [GoodAnswer] = [],
         past: [Session] = [], isOpening: Bool = false) {
        self.gameTitle = gameTitle
        self.core = core
        self.addOns = addOns
        self.ongoing = ongoing
        self.goodAnswers = goodAnswers
        self.past = past
        self.isOpening = isOpening
    }

    init(_ game: LibraryEntry, sessions log: SessionLog, isOpening: Bool = false, now: Date = .now) {
        let books = game.books.map {
            Book(fileName: $0.fileName, title: $0.title, role: $0.role, inPlay: $0.inPlay, isLastCore: game.isLastCore($0.fileName),
                 isOnlyBook: game.isOnlyBook($0.fileName))
        }
        self.init(gameTitle: game.title, core: books.filter { $0.role == .core }, addOns: books.filter { $0.role == .addOn },
                  ongoing: log.ongoing.map { Session($0, now: now) },
                  goodAnswers: log.goodAnswers.map {
                      GoodAnswer(sessionID: $0.session.id, turnID: $0.turn.id, verdict: $0.turn.answer.verdict,
                                 question: $0.turn.answer.restatedQuestion, day: $0.session.dayLabel(now: now))
                  },
                  past: log.past.map { Session($0, now: now) }, isOpening: isOpening)
    }
}
