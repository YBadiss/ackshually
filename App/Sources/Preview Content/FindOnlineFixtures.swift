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

    static func model(_ phase: FindOnlineModel.Phase, rows: [FindOnlineModel.Row] = rows(), query: String = query) -> FindOnlineModel {
        FindOnlineModel(query: query, phase: phase, rows: rows)
    }

    static var results: FindOnlineModel { model(.done) }
    static var searching: FindOnlineModel { model(.searching("woodlandgames.example"), rows: rows([law, learning])) }
    static var idle: FindOnlineModel { model(.idle, rows: [], query: "") }
    static var nothing: FindOnlineModel { model(.done, rows: [], query: "Lanternfall") }
    static var failed: FindOnlineModel { model(.failed("No connection. Try again."), rows: []) }
    static var noPDF: FindOnlineModel { model(.done, rows: rows([link]), query: "Moonlit Harbour") }
    static var downloading: FindOnlineModel {
        var r = rows()
        r[0].download = .done
        r[2].download = .loading(0.4)
        r[3].download = .waiting
        return model(.downloading, rows: r)
    }
    static var downloadFailed: FindOnlineModel {
        var r = rows()
        r[0].download = .done
        r[2].download = .failed("The site doesn't allow app downloads. Open it in Safari", openInBrowser: true)
        r[2].isTicked = false
        r[3].download = .failed("Not a PDF", openInBrowser: false)
        r[3].isTicked = false
        return model(.done, rows: r)
    }
}
