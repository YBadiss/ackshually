import Foundation
import Observation
import AckshuallyCore

/// Books on the server (S2, #56), an open game's or a just-added import's: uploaded if the server doesn't have them, then
/// followed until it has read them. A game can't be asked about before that (`reading`). Each OCR'd copy is handed back
/// once read, so the library keeps the book with its text layer (PDFKit search and selection, and no second reading after
/// the server forgets the book). The PDF is readable the whole time.
@MainActor
@Observable
final class BookPreparationModel {
    /// Why the books can't be asked about yet; nil: they can (read, no server, or the server can't be reached: asking says so).
    private(set) var reading: BookReading?

    /// A book of the game: its library file (nil for a file outside the library), its name, and its bytes.
    struct Book: Sendable {
        var fileName: String?
        var title = ""
        var pages = 0
        var pdf: Data
    }

    private struct Followed {
        var book: Book
        var id: String
        var status: ServerOCRStatus?

        /// Still on its way: unknown to the server, or not read to the end.
        var isUnderWay: Bool {
            guard let status else { return true }
            return status.reading.map { $0.state == .reading } ?? status.isWorking
        }
        var hasFailed: Bool { status?.reading?.state == .failed }
        /// An older server answers at any time.
        var blocks: Bool { status == nil || status?.reading?.state == .reading }
    }

    /// Looks this many times in a row at a server it can't reach.
    private static let mostMisses = 20

    @ObservationIgnored private let preparation: any BookPreparation
    @ObservationIgnored private let interval: Duration
    @ObservationIgnored private var task: Task<Void, Never>?
    /// `start`'s, for `again`.
    @ObservationIgnored private var follow: (() -> Void)?
    @ObservationIgnored private var failed: [String] = []

    init(preparation: any BookPreparation, interval: Duration = .seconds(1.5)) {
        self.preparation = preparation
        self.interval = interval
    }

    /// Follows `books`. `onLanguage`: a library book's language as the server detected it (#102; file name, code), once known.
    /// `onCopy`: a library book's OCR'd copy (file name, bytes). `onFinish`: every book is read (or couldn't be), its copy
    /// handed back; not called when stopped.
    func start(_ books: [Book], onLanguage: (@MainActor (String, String) -> Void)? = nil,
               onCopy: @escaping @MainActor (String, Data) -> Void, onFinish: (@MainActor () -> Void)? = nil) {
        stop()
        guard preparation.isAvailable, !books.isEmpty else { onFinish?(); return }
        follow = { [weak self] in
            self?.task = Task { [weak self] in
                await self?.run(books, onLanguage: onLanguage, onCopy: onCopy)
                if !Task.isCancelled { onFinish?() }
            }
        }
        follow?()
    }

    private func run(_ books: [Book], onLanguage: (@MainActor (String, String) -> Void)?, onCopy: @MainActor (String, Data) -> Void) async {
        var followed = books.map { Followed(book: $0, id: BookFile.serverID(fileName: $0.fileName, pdf: $0.pdf)) }
        var misses = 0
        while !Task.isCancelled {
            do {
                for i in followed.indices where followed[i].isUnderWay {
                    let status = try await look(at: followed[i], among: followed)
                    guard !Task.isCancelled else { return }
                    followed[i].status = status
                    if let language = status?.language, let name = followed[i].book.fileName { onLanguage?(name, language) }
                    if let name = followed[i].book.fileName, !followed[i].isUnderWay, status?.hasCopy == true,
                       let data = try? await preparation.copy(id: followed[i].id), !Task.isCancelled {
                        onCopy(name, data)
                    }
                }
                misses = 0
            } catch let e as ClaudeAPIError where (400..<500).contains(e.status) {
                break  // It won't take this book: asking says why.
            } catch {
                misses += 1
                guard misses < Self.mostMisses else { break }
            }
            guard !Task.isCancelled else { return }
            show(Self.reading(followed, isKnown: misses == 0))
            failed = followed.filter(\.hasFailed).map(\.id)
            if misses == 0, !followed.contains(where: \.isUnderWay) { return }
            try? await Task.sleep(for: interval)
        }
        if !Task.isCancelled { show(nil) }
    }

    /// The book's status, after sending it when the server doesn't have it.
    private func look(at book: Followed, among all: [Followed]) async throws -> ServerOCRStatus? {
        if let status = try await preparation.status(id: book.id) { return status }
        guard !Task.isCancelled else { return nil }
        show(Self.reading(all, isKnown: true))
        try await preparation.upload(book.book.pdf, id: book.id)
        guard let status = try await preparation.status(id: book.id) else { throw URLError(.badServerResponse) }
        return status
    }

    /// What's left of them together. Not `isKnown`: the server didn't answer, so nothing says they aren't read.
    private static func reading(_ books: [Followed], isKnown: Bool) -> BookReading? {
        if let b = books.first(where: \.hasFailed) { return .failed(title: b.book.title) }
        let left = books.filter { $0.blocks && (isKnown || $0.status != nil) }
        guard !left.isEmpty else { return nil }
        let statuses = left.compactMap(\.status)
        return .underway(pages: left.reduce(0) { $0 + ($1.status?.reading?.pages ?? $1.book.pages) },
                         seconds: statuses.count == left.count ? statuses.compactMap(\.reading?.seconds).max() : nil,
                         scans: .init(done: statuses.reduce(0) { $0 + min($1.done, $1.pages) }, total: statuses.reduce(0) { $0 + $1.pages }))
    }

    /// Try Again on a book that couldn't be read.
    func again() {
        guard case .failed = reading, let follow else { return }
        task?.cancel()
        let preparation = preparation, ids = failed
        show(.underway(pages: 0, seconds: nil))
        task = Task {
            for id in ids { try? await preparation.readAgain(id: id) }
            if !Task.isCancelled { follow() }
        }
    }

    func stop() {
        task?.cancel()
        task = nil
        follow = nil
        show(nil)
    }

    /// Also previews and layout tests: a fixed state.
    func show(_ r: BookReading?) { if reading != r { reading = r } }
}
