import Foundation
import AckshuallyCore

/// Find Online (S15) fixtures: made-up games and publisher sites (Woodland Court by Woodland Games, with its Rivers
/// expansion; a BoardGameGeek link for a game with no official PDF).
@MainActor
enum FindOnlineFixtures {
    static let law = FoundRulebook(game: "Woodland Court", title: "Law of Woodland Court", role: .core,
                                   url: URL(string: "https://cdn.woodlandgames.example/law-oct-2025.pdf")!,
                                   sourceDomain: "cdn.woodlandgames.example", version: "Oct 2025", language: "en")
    static let oldLaw = FoundRulebook(game: "Woodland Court", title: "Law of Woodland Court", role: .core,
                                      url: URL(string: "https://cdn.woodlandgames.example/law-sep-2024.pdf")!,
                                      sourceDomain: "cdn.woodlandgames.example", version: "Sep 2024", language: "en",
                                      isCurrent: false, note: "Sep 2024; a newer Oct 2025 version exists")
    static let learning = FoundRulebook(game: "Woodland Court", title: "Learning to Play", role: .core,
                                        url: URL(string: "https://cdn.woodlandgames.example/learning.pdf")!,
                                        sourceDomain: "cdn.woodlandgames.example", version: "Oct 2020", language: "en")
    static let rivers = FoundRulebook(game: "Woodland Court", title: "Rivers Expansion Rules", role: .addOn,
                                      url: URL(string: "https://cdn.woodlandgames.example/rivers.pdf")!,
                                      sourceDomain: "cdn.woodlandgames.example", version: "Oct 2020", language: "en")
    static let link = FoundRulebook(game: "Moonlit Harbour", title: "Moonlit Harbour", role: .core,
                                    url: URL(string: "https://boardgamegeek.com/boardgame/1/moonlit-harbour")!,
                                    sourceDomain: "boardgamegeek.com", language: "en", isOfficial: false, downloadable: false,
                                    note: "No official PDF found; BGG's files need a login")

    static let books = [law, oldLaw, learning, rivers]

    static func rows(_ books: [FoundRulebook] = books) -> [FindOnlineModel.Row] {
        books.map { FindOnlineModel.Row(book: $0, isTicked: $0.isSuggested) }
    }

    /// The search as the server streams it.
    static var events: [FindEvent] {
        [.searching("woodland court rulebook"), .reading("woodlandgames.example")] + books.map(FindEvent.found) + [.done(rows: books.count)]
    }

    static let query = "Woodland Court with Rivers"

    static func model(_ phase: FindOnlineModel.Phase, rows: [FindOnlineModel.Row] = rows(), items: [FindOnlineModel.Item] = [],
                      query: String = query) -> FindOnlineModel {
        FindOnlineModel(query: query, phase: phase, rows: rows, items: items)
    }

    static var results: FindOnlineModel { model(.found) }
    static var searching: FindOnlineModel { model(.searching("woodlandgames.example"), rows: rows([law, learning])) }
    static var idle: FindOnlineModel { model(.idle, rows: [], query: "") }
    static var nothing: FindOnlineModel { model(.found, rows: [], query: "Lanternfall") }
    static var failed: FindOnlineModel { model(.failed("No connection. Try again."), rows: []) }
    static var noPDF: FindOnlineModel { model(.found, rows: rows([link]), query: "Moonlit Harbour") }

    // MARK: Languages (#102)

    /// The French rules, made up like the others.
    static let loi = FoundRulebook(game: "Woodland Court", title: "La Loi de Woodland Court", role: .core,
                                   url: URL(string: "https://fr.woodlandgames.example/loi.pdf")!,
                                   sourceDomain: "fr.woodlandgames.example", version: "Oct 2025", language: "fr")

    /// Searched in French: the French book first and ticked, the English ones after it, marked and not ticked.
    static var inFrench: FindOnlineModel {
        FindOnlineModel(query: "Woodland Court", phase: .found, rows: [FindOnlineModel.Row(book: loi, isTicked: true)]
            + [law, learning].map { FindOnlineModel.Row(book: $0, isTicked: false, isOtherLanguage: true) }, language: "fr")
    }

    static func item(_ book: FoundRulebook, _ steps: [FindOnlineModel.Step: FindOnlineModel.StepState], failure: ImportFailure? = nil) -> FindOnlineModel.Item {
        var i = FindOnlineModel.Item(book: book)
        for (k, v) in steps { i.steps[k] = v }
        i.failure = failure
        return i
    }

    /// Step 3: one file done (shrunk), one reading, one downloading.
    static var processingItems: [FindOnlineModel.Item] {
        [item(law, [.download: .done("96 MB"), .shrink: .done("96 MB → 18 MB"), .read: .done(nil), .sort: .done("Core")]),
         item(learning, [.download: .done("4.2 MB"), .shrink: .skipped, .read: .working(nil)]),
         item(rivers, [.download: .working(0.4)])]
    }
    static var processing: FindOnlineModel { model(.processing, items: processingItems) }
    static var allFailed: FindOnlineModel {
        model(.allFailed, items: [
            item(law, [.download: .failed], failure: ImportFailure(step: .download, message: "The site doesn't allow app downloads. Open it in Safari", openInBrowser: true)),
            item(rivers, [.download: .failed], failure: ImportFailure(step: .download, message: "The file is gone from the site")),
        ])
    }

    // MARK: Step 4

    static let stageBooks: [FoundStage.Book] = [
        .init(fileName: "woodland-law.pdf", title: "Law of Woodland Court", role: .core, source: "cdn.woodlandgames.example",
              firstPages: "The Law of Woodland Court · October 2025 · Contents", serverID: "a"),
        .init(fileName: "woodland-learning.pdf", title: "Learning to Play", role: .core, source: "cdn.woodlandgames.example",
              firstPages: "Welcome to the Court. This book teaches you to play", serverID: "b"),
        .init(fileName: "woodland-rivers.pdf", title: "Rivers Expansion Rules", role: .addOn, source: "cdn.woodlandgames.example",
              firstPages: "Rivers · a new faction and the river board", serverID: "c"),
    ]

    /// A new game, every file in.
    static var confirmNew: FoundConfirmContent {
        var stage = FoundStage(name: "Woodland Court", existingID: nil, createsNew: true, books: stageBooks, failed: [], gameID: nil)
        stage.rebuild(games: [])
        return FoundConfirmContent(stage: stage, games: [])
    }

    /// Power Plant Rush is in My Games: Add is the default; one file failed.
    static var confirmExisting: FoundConfirmContent {
        let games = AddRulebooksFixtures.games
        let books: [FoundStage.Book] = [
            .init(fileName: "solar.pdf", title: "Solar Expansion", role: .addOn, source: "powerplantrush.example", firstPages: "Solar Expansion · new plants", serverID: "s"),
            .init(fileName: "storms.pdf", title: "Storms", role: .addOn, source: "powerplantrush.example", firstPages: "Storms · weather cards", serverID: "t"),
        ]
        var stage = FoundStage(name: "Power Plant Rush", existingID: games[0].id, createsNew: false, books: books,
                               failed: [("Promo Plants", "The file is gone from the site")], gameID: nil)
        stage.rebuild(games: games)
        return FoundConfirmContent(stage: stage, games: games)
    }
}
