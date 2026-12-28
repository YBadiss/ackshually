import SwiftUI
import Synchronization
import AckshuallyCore

/// Add a Game (S14) for previews and tests: made-up rulebooks.
@MainActor
enum AddGameFixtures {
    nonisolated static let found = [
        FoundRulebook(id: "a", title: "Tile Garden: rules of play", site: "tilegarden.example", pages: 16, language: "en", rank: 0),
        FoundRulebook(id: "b", title: "Tile Garden", site: "games.example", pages: 6, language: "fr", rank: 1),
        FoundRulebook(id: "c", title: "Tile Garden, summer edition", site: "shop.example", pages: 1, language: nil, rank: 3),
    ]

    static let page = GamePageFixtures.madeUpCover("Tile Garden", color: 0x2F5E8C)

    static func searched(_ finder: ScriptedFinder = ScriptedFinder(found)) -> AddGameModel {
        let m = AddGameModel(finder: finder, name: "Tile Garden", language: "en")
        m.start()
        return m
    }

    static func screen(_ model: AddGameModel, canScan: Bool = true) -> some View {
        AddGameScreen(model: model, onFiles: { _ in }, onScan: { _ in }, canScan: canScan).themed()
    }
}

/// The server's search for previews and tests: fixed results, in the order given. `ends: false` keeps searching.
final class ScriptedFinder: RulebookFinding {
    let results: [FoundRulebook]
    let ends: Bool
    let pdf: Data
    let language: String?
    private let state: Mutex<(failure: (any Error & Sendable)?, takeFailure: (any Error & Sendable)?, searches: [String])>

    init(_ results: [FoundRulebook] = [], ends: Bool = true, failure: (any Error & Sendable)? = nil, takeFailure: (any Error & Sendable)? = nil,
         pdf: Data = Data(), language: String? = nil) {
        self.results = results
        self.ends = ends
        self.pdf = pdf
        self.language = language
        state = Mutex((failure, takeFailure, []))
    }

    /// "azul fr", for each search.
    var searches: [String] { state.withLock { $0.searches } }

    func find(_ game: String, language: String) -> AsyncThrowingStream<FoundRulebook, Error> {
        let failure = state.withLock {
            $0.searches.append("\(game) \(language)")
            return $0.failure
        }
        return AsyncThrowingStream { c in
            results.forEach { c.yield($0) }
            if ends { c.finish(throwing: failure) }
        }
    }

    func page(id: String, large: Bool) async throws -> Data {
        await GamePageFixtures.madeUpCover("Tile Garden", color: 0x2F5E8C).jpegData(compressionQuality: 0.8) ?? Data()
    }

    func take(id: String) async throws -> (pdf: Data, language: String?) {
        if let failure = state.withLock({ $0.takeFailure }) { throw failure }
        return (pdf, language)
    }
}
