import SwiftUI
import AckshuallyCore

/// Game page (S13) and session (S12) fixtures: Power Plant Rush with its made-up add-ons. Day labels are fixed text,
/// so previews and snapshots don't depend on the clock.
@MainActor
enum GamePageFixtures {
    static let sampleID = Library.sampleFileName

    static let books: [GamePageContent.Book] = [
        .init(fileName: sampleID, title: "Power Plant Rush", role: .core, inPlay: true, isLastCore: true),
        .init(fileName: Library.sampleExpansionFileName, title: "Solar Expansion", role: .addOn, inPlay: true, isLastCore: false),
        .init(fileName: "storms.pdf", title: "Storms", role: .addOn, inPlay: false, isLastCore: false),
        .init(fileName: "faq.pdf", title: "FAQ and Errata (2024)", role: .addOn, inPlay: true, isLastCore: false),
    ]

    static let tonight = GamePageContent.Session(id: UUID(uuidString: "00000000-0000-0000-0000-00000000000a")!, day: "Tonight",
                                                 detail: "Solar Expansion, FAQ and Errata (2024) · 6 questions", questionCount: 6)

    static let pastSessions: [GamePageContent.Session] = [
        .init(id: UUID(uuidString: "00000000-0000-0000-0000-00000000000b")!, day: "Saturday", detail: "Solar Expansion · 3 questions",
              questionCount: 3),
        .init(id: UUID(uuidString: "00000000-0000-0000-0000-00000000000c")!, day: "14 Nov", detail: "1 question", questionCount: 1),
    ]

    static let goodAnswers: [GamePageContent.GoodAnswer] = [
        .init(sessionID: tonight.id, turnID: UUID(uuidString: "00000000-0000-0000-0000-0000000000a1")!,
              verdict: "Keep 2 energy on the Battery, discard 1.", question: "3 energy and a Battery at end of turn", day: "Tonight"),
        .init(sessionID: pastSessions[0].id, turnID: UUID(uuidString: "00000000-0000-0000-0000-0000000000b1")!,
              verdict: "Yes, but only one Battery per player.", question: "Can I buy a second Battery?", day: "Saturday"),
    ]

    /// A session tonight, 👍 answers and past sessions.
    static let ongoing = GamePageContent(gameTitle: "Power Plant Rush", core: [books[0]], addOns: Array(books.dropFirst()),
                                         ongoing: tonight, goodAnswers: goodAnswers, past: pastSessions)

    /// Never played: just the books and Start Session.
    static let fresh = GamePageContent(gameTitle: "Power Plant Rush", core: [books[0]], addOns: Array(books.dropFirst()))

    /// One book, played before.
    static let oneBook = GamePageContent(gameTitle: "Tile Garden", core: [
        .init(fileName: "tile-garden.pdf", title: "Tile Garden", role: .core, inPlay: true, isLastCore: true, isOnlyBook: true),
    ], addOns: [], past: [pastSessions[1]])

    static var opening: GamePageContent { var c = fresh; c.isOpening = true; return c }

    static func page(_ c: GamePageContent) -> some View {
        NavigationStack { GamePageView(content: c, actions: .none) }
    }

    /// A library holding the sample with Solar Expansion (ticked) as an add-on, both real generated files.
    static func library() -> LibraryModel {
        let storage = InMemoryLibraryStorage()
        let model = LibraryModel(dependencies: .inMemory(library: storage))
        model.seedSampleSet()
        return model
    }

    // MARK: Session (S12)

    static let questions = SessionQuestionsContent(day: "Tonight", started: "21:04", questions: [
        .init(id: goodAnswers[0].turnID, question: "3 energy and a Battery at end of turn", verdict: "Keep 2 energy on the Battery, discard 1.",
              rating: true, isCurrent: false),
        .init(id: UUID(uuidString: "00000000-0000-0000-0000-0000000000a2")!, question: "Can I trade a power plant?",
              verdict: "No: plants can't be traded.", rating: false, isCurrent: false),
        .init(id: UUID(uuidString: "00000000-0000-0000-0000-0000000000a3")!, question: "When does step 3 start?",
              verdict: "When the Step 3 card is drawn.", rating: nil, isCurrent: true),
    ], isOngoing: true)

    static var pastQuestions: SessionQuestionsContent {
        var q = questions
        q.day = "Saturday"
        q.isOngoing = false
        return q
    }
}
