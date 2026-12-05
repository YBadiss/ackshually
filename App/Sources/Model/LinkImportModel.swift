import Foundation
import Observation

/// Adding a rulebook from the web (replaces Find Online, decision 2026-12-05): ＋ → Search the Web opens the in-app
/// browser on a search for the game's rules PDF; the user opens the PDF and taps Share → Add to My Games. ＋ → Paste a
/// Link takes a link to a PDF. Both download on the device (`PDFDownloading`), then hand the file to the usual review
/// (S14, `onDownloaded`), which names the game and each book's role from the PDF like picked files.
@MainActor
@Observable
final class LinkImportModel {
    /// The alert on screen: the game to search for (pre-filled on a game's page), or the link to paste.
    enum Prompt: Equatable {
        case search(game: String, gameID: String?)
        case link(gameID: String?)
    }

    /// The in-app browser's page and the game it adds to.
    struct Page: Identifiable, Equatable {
        let url: URL
        let gameID: String?
        var id: URL { url }
    }

    /// A download in progress: the site, and how far (nil while the site hasn't said how big).
    struct Download: Equatable {
        let host: String
        var fraction: Double?
    }

    var prompt: Prompt?
    /// The Search the Web alert's item (nil while the other alert, or none, is up).
    var searchPrompt: Prompt? {
        get { prompt?.isSearch == true ? prompt : nil }
        set { if newValue == nil, prompt?.isSearch == true { prompt = nil } }
    }
    /// The Paste a Link alert's item.
    var linkPrompt: Prompt? {
        get { prompt?.isLink == true ? prompt : nil }
        set { if newValue == nil, prompt?.isLink == true { prompt = nil } }
    }
    /// The in-app browser is up on this page; set to nil when it closes.
    var page: Page?
    private(set) var download: Download?
    /// Shown in an alert ("Couldn't Add the Rulebook"); cleared when it closes.
    var error: String?

    /// The PDF is on the device: the library opens its review (and deletes the file once copied).
    @ObservationIgnored var onDownloaded: ((URL, String?) -> Void)?

    @ObservationIgnored private let downloader: any PDFDownloading
    @ObservationIgnored private let language: String
    @ObservationIgnored private var task: Task<Void, Never>?

    /// `language`: the app's (ISO 639-1), for the search's words and the results' language.
    init(downloader: any PDFDownloading, language: String = LanguageDisplay.app()) {
        self.downloader = downloader
        self.language = language
    }

    // MARK: Search the Web

    /// ＋ → Search the Web: asks which game (My Games), or confirms the game's name (a game's page).
    func askToSearch(game: String = "", gameID: String? = nil) {
        guard download == nil else { return }
        prompt = .search(game: game, gameID: gameID)
    }

    /// The alert's Search: the in-app browser opens on the search. An empty name does nothing.
    func search(_ game: String, gameID: String?) {
        prompt = nil
        guard let url = Self.searchURL(for: game, language: language) else { return }
        page = Page(url: url, gameID: gameID)
    }

    /// "Root rules pdf" (English), "Root règles pdf" (French), on Google in the app's language.
    static func searchURL(for game: String, language: String) -> URL? {
        let name = game.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return nil }
        let words = language == "fr" ? "règles pdf" : "rules pdf"
        var c = URLComponents(string: "https://www.google.com/search")!
        c.queryItems = [URLQueryItem(name: "q", value: "\(name) \(words)"), URLQueryItem(name: "hl", value: language)]
        return c.url
    }

    /// Share → Add to My Games in the in-app browser (once it has closed): the page on screen, usually the PDF.
    func addFromBrowser(_ url: URL, gameID: String?) {
        page = nil
        start(url, gameID: gameID)
    }

    // MARK: Paste a Link

    func askForLink(gameID: String? = nil) {
        guard download == nil else { return }
        prompt = .link(gameID: gameID)
    }

    /// The alert's Add: the first web address in the text (a pasted message works too).
    func add(link text: String, gameID: String?) {
        prompt = nil
        guard let url = Self.link(in: text) else {
            error = String(localized: "That's not a web address. Copy the PDF's link and try again.", comment: "Paste a Link: the text has no link in it")
            return
        }
        start(url, gameID: gameID)
    }

    /// The first http(s) address in `text` ("example.com/rules.pdf" too); http becomes https except on this Mac's
    /// network (UI tests' stub), as the app only loads secure pages.
    static func link(in text: String) -> URL? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return nil }
        let range = NSRange(trimmed.startIndex..., in: trimmed)
        let urls = detector.matches(in: trimmed, range: range).compactMap(\.url)
        guard var c = urls.first(where: { ["http", "https"].contains($0.scheme?.lowercased()) }).flatMap({ URLComponents(url: $0, resolvingAgainstBaseURL: false) }),
              let host = c.host, !host.isEmpty else { return nil }
        if c.scheme?.lowercased() == "http", host != "127.0.0.1", host != "localhost" { c.scheme = "https" }
        return c.url
    }

    // MARK: Downloading

    func cancelDownload() {
        task?.cancel()
        task = nil
        download = nil
    }

    private func start(_ url: URL, gameID: String?) {
        guard download == nil else { return }
        error = nil
        download = Download(host: Self.displayHost(url))
        let downloader = downloader
        task = Task { [weak self] in
            do {
                let file = try await downloader.download(url) { fraction in
                    Task { @MainActor in self?.progressed(fraction) }
                }
                try Task.checkCancellation()
                self?.finished(file, gameID: gameID)
            } catch is CancellationError {
                return
            } catch {
                self?.failed(error)
            }
        }
    }

    private func progressed(_ fraction: Double) {
        guard download != nil else { return }
        download?.fraction = min(max(fraction, 0), 1)
    }

    private func finished(_ file: URL, gameID: String?) {
        task = nil
        download = nil
        onDownloaded?(file, gameID)
    }

    private func failed(_ error: Error) {
        task = nil
        download = nil
        self.error = Self.message(for: error)
    }

    static func message(for error: Error) -> String {
        switch error as? PDFDownloadError {
        case .notPDF:
            String(localized: "That link isn't a PDF. Open the rulebook PDF itself, then share it or copy its link.", comment: "Add from a link: the page isn't a PDF")
        case .tooBig(let maxMB):
            String(localized: "The PDF is too big (over \(maxMB) MB).", comment: "Add from a link: the PDF is over the size cap, in megabytes")
        case .site(let status):
            String(localized: "The site answered \(status). Try another link.", comment: "Add from a link: the site's HTTP status code")
        case .unreachable, nil:
            String(localized: "Couldn't reach the site. Check the connection and try again.", comment: "Add from a link: no connection or the site is down")
        }
    }

    /// "ledergames.com" for "www.ledergames.com".
    static func displayHost(_ url: URL) -> String {
        let host = url.host() ?? url.absoluteString
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }
}

extension LinkImportModel.Prompt {
    var isSearch: Bool { if case .search = self { true } else { false } }
    var isLink: Bool { if case .link = self { true } else { false } }
    var gameID: String? {
        switch self {
        case .search(_, let id), .link(let id): id
        }
    }
}
