import SwiftUI
import PDFKit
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
                                                 detail: "Solar Expansion, FAQ and Errata (2024) · 6 questions", questionCount: 6,
                                                 books: [sampleID, Library.sampleExpansionFileName, "faq.pdf"],
                                                 addOns: ["Solar Expansion", "FAQ and Errata (2024)"], started: "Started tonight")

    /// The core book alone, no questions yet.
    static let baseOnly = GamePageContent.Session(id: UUID(uuidString: "00000000-0000-0000-0000-00000000000d")!, day: "Today",
                                                  detail: "No arguments yet", questionCount: 0, books: [sampleID],
                                                  started: "Started today", questionText: "No arguments yet")

    /// Six books: four in the pile, "+2"; the top cover is grey (FAQ), so the backdrop is the fallback.
    static let bigSession = GamePageContent.Session(
        id: UUID(uuidString: "00000000-0000-0000-0000-00000000000e")!, day: "Yesterday", detail: "12 questions", questionCount: 12,
        books: [sampleID, "reference.pdf", Library.sampleExpansionFileName, "storms.pdf", "harbour.pdf", "faq.pdf"],
        addOns: ["Solar Expansion", "Storms", "Harbour", "FAQ and Errata (2024)"], started: "Started yesterday")

    // MARK: Covers

    /// The generated sample's first page, and made-up covers for the made-up add-ons (never a real rulebook).
    static let covers: [String: UIImage] = {
        var c: [String: UIImage] = [:]
        if let page = PDFDocument(url: Fixtures.rulebookURL)?.page(at: 0) {
            c[sampleID] = page.thumbnail(of: CGSize(width: 300, height: 400), for: .cropBox)
        }
        c[Library.sampleExpansionFileName] = madeUpCover("Solar Expansion", color: 0xE0A23A)
        c["storms.pdf"] = madeUpCover("Storms", color: 0x2F5E8C)
        c["harbour.pdf"] = madeUpCover("Harbour", color: 0x3D7A5A)
        c["reference.pdf"] = madeUpCover("Reference", color: 0x7A3D6B)
        c["faq.pdf"] = madeUpCover("FAQ and Errata", color: 0xF2F2F2, text: 0x333333)
        c["loi-de-root.pdf"] = madeUpCover("La Loi de Root", color: 0xC2552B)
        c["riviere.pdf"] = madeUpCover("La Rivière", color: 0x2B7FA8)
        return c
    }()

    static var tonightCovers: [UIImage?] { tonight.pileBooks.map { covers[$0] } }
    static var baseCovers: [UIImage?] { baseOnly.pileBooks.map { covers[$0] } }
    static var pileCovers: [UIImage?] { bigSession.pileBooks.map { covers[$0] } }

    /// A plain coloured page with a title band: stands in for an add-on's cover in previews and tests.
    static func madeUpCover(_ title: String, color: UInt32, text: UInt32 = 0xFFFFFF) -> UIImage {
        let size = CGSize(width: 240, height: 320)
        return UIGraphicsImageRenderer(size: size).image { ctx in
            UIColor(hex: color).setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            UIColor(hex: text, alpha: 0.25).setFill()
            ctx.fill(CGRect(x: 0, y: 200, width: size.width, height: 6))
            let style = NSMutableParagraphStyle()
            style.alignment = .center
            (title as NSString).draw(in: CGRect(x: 16, y: 80, width: size.width - 32, height: 120), withAttributes: [
                .font: UIFont.systemFont(ofSize: 30, weight: .heavy), .foregroundColor: UIColor(hex: text), .paragraphStyle: style,
            ])
        }
    }

    static let pastSessions: [GamePageContent.Session] = [
        .init(id: UUID(uuidString: "00000000-0000-0000-0000-00000000000b")!, day: "Saturday", detail: "Solar Expansion · 3 questions",
              questionCount: 3, language: "en"),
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

    /// Never played: just the books and Let's Play.
    static let fresh = GamePageContent(gameTitle: "Power Plant Rush", core: [books[0]], addOns: Array(books.dropFirst()))

    /// Chess as it comes with an account: its questions to tap, its rulebook in two languages.
    static var chess: GamePageContent {
        GamePageContent(LibraryFixtures.chess, sessions: SessionLog(gameID: StarterGame.id), preferred: ["en"])
    }

    /// One book, played before.
    static let oneBook = GamePageContent(gameTitle: "Tile Garden", core: [
        .init(fileName: "tile-garden.pdf", title: "Tile Garden", role: .core, inPlay: true, isLastCore: true, isOnlyBook: true),
    ], addOns: [], past: [pastSessions[1]])

    static var opening: GamePageContent { var c = fresh; c.isOpening = true; return c }

    /// Six books, four of them in a session: the pile's "+N", a long row of covers.
    static var manyBooks: GamePageContent {
        let extra: [GamePageContent.Book] = [
            .init(fileName: "reference.pdf", title: "Rules Reference, Second Printing", role: .core, inPlay: true, isLastCore: false),
            .init(fileName: "harbour.pdf", title: "Harbour", role: .addOn, inPlay: true, isLastCore: false),
        ]
        var core = [books[0]]
        core[0].isLastCore = false
        return GamePageContent(gameTitle: "Power Plant Rush", core: core + [extra[0]], addOns: Array(books.dropFirst()) + [extra[1]],
                               ongoing: bigSession, past: pastSessions)
    }

    // MARK: Languages (#102)

    /// "Root" with English and French books, made up for the fixtures (generated covers and text, never the real
    /// game's pages): the French session's books.
    static let frenchBooks: [GamePageContent.Book] = [
        .init(fileName: "loi-de-root.pdf", title: "La Loi de Root", role: .core, inPlay: true, isLastCore: false, language: "fr"),
        .init(fileName: "riviere.pdf", title: "La Rivière", role: .addOn, inPlay: true, isLastCore: false, language: "fr"),
        .init(fileName: "faq.pdf", title: "FAQ and Errata (2024)", role: .addOn, inPlay: false, isLastCore: false, language: "multi"),
    ]

    static let frenchTonight = GamePageContent.Session(id: UUID(uuidString: "00000000-0000-0000-0000-0000000000f1")!, day: "Tonight",
                                                       detail: "La Rivière · 2 questions", questionCount: 2,
                                                       books: ["loi-de-root.pdf", "riviere.pdf"], addOns: ["La Rivière"],
                                                       started: "Started tonight", language: "fr")

    /// A game with books in two languages, French picked: the picker, the French books, a French session tonight and
    /// an English one last week.
    static let twoLanguages = GamePageContent(
        gameTitle: "Root", core: [frenchBooks[0]], addOns: Array(frenchBooks.dropFirst()), languages: ["en", "fr"], language: "fr",
        ongoing: frenchTonight,
        past: [.init(id: UUID(uuidString: "00000000-0000-0000-0000-0000000000f2")!, day: "Saturday", detail: "Riverfolk · 4 questions",
                     questionCount: 4, language: "en")])

    /// The same without a session: the picker right under "New Session".
    static var twoLanguagesFresh: GamePageContent { var c = twoLanguages; c.ongoing = nil; c.past = []; return c }

    static func page(_ c: GamePageContent) -> some View {
        NavigationStack { GamePageView(content: c, actions: .none, covers: covers) }
    }

    /// A library holding the sample with Solar Expansion (ticked) as an add-on, both real generated files.
    static func library() -> LibraryModel {
        let storage = InMemoryLibraryStorage()
        let model = LibraryModel(dependencies: .inMemory(library: storage))
        model.seedSampleSet()
        return model
    }

    /// A library holding "Root" in two languages: the generated English sample as "Law of Root" and a generated French
    /// book ("La Loi de Root", `FixtureRulebook.frenchRootPages`), each with its language, French picked.
    static func frenchLibrary(storage: InMemoryLibraryStorage = InMemoryLibraryStorage()) -> LibraryModel {
        let model = LibraryModel(dependencies: .inMemory(library: storage))
        model.preferredLanguages = ["fr", "en"]
        model.seedTwoLanguages()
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
