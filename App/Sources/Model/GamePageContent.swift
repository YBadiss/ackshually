import Foundation
import AckshuallyCore

/// What a game's page (S13) shows: the ongoing session (Continue), the next session's language (#102, when the game
/// has books in several) and its books as a checklist (New Session; managed on the same rows), the 👍 answers of every
/// session (Good Answers) and the past sessions. Built from the library index and the game's `SessionLog`; the leaf
/// views render it.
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
        /// ISO 639-1, "multi", or nil while unknown (#102).
        var language: String? = nil
        var id: String { fileName }

        var removal: Removal { isOnlyBook ? .asksToDeleteGame : isLastCore ? .none : .undoable }
    }

    /// A session row: "Tonight", "Riverfolk, Underworld · 6 questions"; for the ongoing one, the hero's pile and lines.
    struct Session: Identifiable, Equatable {
        /// The pile draws at most this many covers; the rest are a "+N" tag.
        static let pileMax = 4

        var id: UUID
        var day: String
        var detail: String
        var questionCount: Int
        /// The session's books (file names), core first, add-ons after.
        var books: [String]
        var addOns: [String]
        /// "Started tonight".
        var started: String
        /// "6 questions", "No arguments yet".
        var questionText: String
        /// The language it's played in (#102): its flag on the hero and the row. nil: unknown (or from before).
        var language: String?

        init(id: UUID, day: String, detail: String, questionCount: Int, books: [String] = [], addOns: [String] = [],
             started: String? = nil, questionText: String? = nil, language: String? = nil) {
            self.language = language
            self.id = id
            self.day = day
            self.detail = detail
            self.questionCount = questionCount
            self.books = books
            self.addOns = addOns
            self.started = started ?? String(localized: "Started \(day)", comment: "Game page: when the ongoing session started; a weekday")
            self.questionText = questionText ?? String(localized: "\(questionCount) questions", comment: "How many questions a session has")
        }

        init(_ s: GameSession, now: Date = .now) {
            self.init(id: s.id, day: s.dayLabel(now: now), detail: s.detail, questionCount: s.turns.count,
                      books: s.pileFileNames, addOns: s.addOnTitles, started: s.startedText(now: now),
                      questionText: s.questionCountText, language: s.language)
        }

        /// The covers drawn in the pile: the top (last) ones, so the add-ons show.
        var pileBooks: [String] { Array(books.suffix(Self.pileMax)) }
        /// The books left out of the pile: the "+N" tag (0: none).
        var hiddenBookCount: Int { max(0, books.count - Self.pileMax) }

        /// Hero line 1: "Started tonight · 6 questions".
        var heroLine: String { "\(started) · \(questionText)" }

        /// Hero line 2: "With Riverfolk and Underworld", "With Riverfolk, Underworld and 3 more", "Base game only".
        var withLine: String {
            switch addOns.count {
            case 0: String(localized: "Base game only", comment: "Game page: the ongoing session has no add-on")
            case 1, 2:
                String(localized: "With \(addOns.formatted(.list(type: .and)))", comment: "Game page: the session's add-ons, “Riverfolk and Underworld”")
            default:
                String(localized: "With \(addOns[0]), \(addOns[1]) and \(addOns.count - 2) more",
                       comment: "Game page: the session's first two add-ons, then how many others")
            }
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
    /// The next session's books: those of `language` (and books of every or no known language).
    var core: [Book]
    var addOns: [Book]
    /// The languages a session can be played in (each with a core book), and the one picked for the next session.
    /// The picker shows only with two or more.
    var languages: [String] = []
    var language: String?
    var ongoing: Session?
    var goodAnswers: [GoodAnswer] = []
    var past: [Session] = []
    /// Let's Play (or Continue) was tapped and the books are being joined.
    var isOpening = false
    /// Chess's questions to tap that weren't asked yet.
    var toTry: [String] = []

    var books: [Book] { core + addOns }

    /// Language first, then books (#102): only for a game with books in several languages.
    var showsLanguagePicker: Bool { languages.count > 1 }

    /// The books a new session would start with: every core book and the ticked add-ons.
    var inPlayCount: Int { books.filter(\.inPlay).count }

    /// "Let's Play · 3 books"; a one-book game just "Let's Play".
    var startTitle: String {
        books.count == 1 ? String(localized: "Let's Play", comment: "Game page: the main button")
            : String(localized: "Let's Play · \(inPlayCount) books", comment: "Game page: the main button; the number of books ticked")
    }

    /// Let's Play while one is ongoing: "End Tonight's Session?" first (one ongoing session per game).
    var startEndsOngoing: Bool { ongoing != nil }

    init(gameTitle: String, core: [Book], addOns: [Book], languages: [String] = [], language: String? = nil,
         ongoing: Session? = nil, goodAnswers: [GoodAnswer] = [], past: [Session] = [], isOpening: Bool = false, toTry: [String] = []) {
        self.gameTitle = gameTitle
        self.core = core
        self.addOns = addOns
        self.languages = languages
        self.language = language
        self.ongoing = ongoing
        self.goodAnswers = goodAnswers
        self.past = past
        self.isOpening = isOpening
        self.toTry = toTry
    }

    /// `preferred`: the device's languages, for a game whose next language isn't chosen yet.
    init(_ game: LibraryEntry, sessions log: SessionLog, isOpening: Bool = false, preferred: [String] = [], now: Date = .now) {
        let next = game.forNextSession(preferring: preferred)
        let books = next.books.filter { $0.belongs(to: next.playLanguage) }.map {
            Book(fileName: $0.fileName, title: $0.title, role: $0.role, inPlay: $0.inPlay, isLastCore: game.isLastCore($0.fileName),
                 isOnlyBook: game.isOnlyBook($0.fileName), language: $0.language)
        }
        self.init(gameTitle: game.title, core: books.filter { $0.role == .core }, addOns: books.filter { $0.role == .addOn },
                  languages: next.languages, language: next.playLanguage,
                  ongoing: log.ongoing.map { Session($0, now: now) },
                  goodAnswers: log.goodAnswers.map {
                      GoodAnswer(sessionID: $0.session.id, turnID: $0.turn.id, verdict: $0.turn.answer.verdict,
                                 question: $0.turn.answer.restatedQuestion, day: $0.session.dayLabel(now: now))
                  },
                  past: log.past.map { Session($0, now: now) }, isOpening: isOpening, toTry: game.questionsToTry(after: log))
    }
}
