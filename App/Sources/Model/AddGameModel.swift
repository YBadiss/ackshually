import UIKit
import Observation
import AckshuallyCore

/// Add a Game (S14): a name, the rulebooks the server finds for it, the first page of one, Add. One per opening of the
/// sheet (`LibraryModel.adding`). Someone who has the rules picks or scans them there instead.
@MainActor
@Observable
final class AddGameModel: Identifiable {
    enum Search: Equatable {
        case notYet, running, done
    }

    /// The field: empty from My Games, the game's name from its page.
    var name: String
    /// The game whose settings it was opened from.
    let gameID: String?
    private(set) var search = Search.notYet
    /// In the search's order, whichever arrived first.
    private(set) var found: [FoundRulebook] = []
    /// The sheet's stack: the one whose first page is on screen, over the results.
    var path: [FoundRulebook] = [] { didSet { if path != oldValue { error = nil } } }
    private(set) var isAdding = false
    private(set) var error: String?
    /// First pages: `small` for the rows, `large` to read.
    private(set) var small: [String: UIImage] = [:]
    private(set) var large: [String: UIImage] = [:]

    /// The PDF of `book`, searched for as `name`, goes into the library. False when it can't.
    @ObservationIgnored var onAdd: (_ book: FoundRulebook, _ pdf: Data, _ name: String) async -> Bool = { _, _, _ in false }

    @ObservationIgnored private let finder: any RulebookFinding
    @ObservationIgnored private let language: String
    @ObservationIgnored private var searched = ""
    @ObservationIgnored private var task: Task<Void, Never>?

    /// `language`: the app's (ISO 639-1).
    init(finder: any RulebookFinding, name: String = "", gameID: String? = nil, language: String = LanguageDisplay.app()) {
        self.finder = finder
        self.name = name
        self.gameID = gameID
        self.language = language
    }

    /// "  azul " → "Azul".
    static func tidied(_ typed: String) -> String {
        let name = typed.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        return name.prefix(1).uppercased() + name.dropFirst()
    }

    var canSearch: Bool { !isAdding && !Self.tidied(name).isEmpty }

    /// Searches for the name typed; a search still running is dropped.
    func start() {
        guard canSearch else { return }
        task?.cancel()
        searched = Self.tidied(name)
        search = .running
        found = []
        path = []
        error = nil
        let results = finder.find(searched, language: language)
        task = Task { [weak self] in
            var problem: String?
            do {
                for try await book in results {
                    guard !Task.isCancelled, let self else { return }
                    found = (found + [book]).sorted { $0.rank < $1.rank }
                }
            } catch {
                problem = Self.message(for: error)
            }
            guard !Task.isCancelled, let self else { return }
            search = .done
            if let problem { self.error = problem }
        }
    }

    func add(_ book: FoundRulebook) {
        guard !isAdding else { return }
        task?.cancel()
        search = .done
        isAdding = true
        error = nil
        let finder = finder
        task = Task { [weak self] in
            do {
                let (pdf, language) = try await finder.take(id: book.id)
                guard !Task.isCancelled, let self else { return }
                var book = book
                book.language = language ?? book.language
                guard await onAdd(book, pdf, searched) else { throw URLError(.cannotDecodeContentData) }
                isAdding = false
            } catch {
                guard !Task.isCancelled, let self else { return }
                isAdding = false
                // The server keeps what it found for a while only.
                if (error as? ClaudeAPIError)?.status == 404 { return start() }
                self.error = String(localized: "The rulebook wasn't added. Check your connection and try again.", comment: "Add a Game: the PDF found couldn't be downloaded")
            }
        }
    }

    func loadPage(of book: FoundRulebook, large isLarge: Bool) async {
        guard (isLarge ? large : small)[book.id] == nil, let jpeg = try? await finder.page(id: book.id, large: isLarge),
              let image = await UIImage(data: jpeg)?.byPreparingForDisplay() else { return }
        if isLarge { large[book.id] = image } else { small[book.id] = image }
    }

    /// The sheet closed.
    func cancel() { task?.cancel() }

    private static func message(for error: Error) -> String {
        (error as? ClaudeAPIError)?.code == "daily_limit"
            ? String(localized: "No more searches today. Back tomorrow!", comment: "Add a Game: the daily limit")
            : String(localized: "The search failed. Try again.", comment: "Add a Game")
    }
}
