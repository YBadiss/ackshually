import Foundation
import Observation
import AckshuallyCore

/// Books on the server (S2, #56), a viewer's or a just-added import's: uploaded, then their OCR progress polled
/// while the server reads scanned pages ("Reading scanned pages 3/8"), and each OCR'd copy handed back once read,
/// so the library keeps the book with its text layer (PDFKit search and selection, and no second reading after
/// the server forgets the book). The PDF is readable and askable the whole time; highlights on pages not read
/// yet show the whole page.
@MainActor
@Observable
final class BookPreparationModel {
    /// What the progress line shows: pages read of the pages that need reading, over the books in play.
    struct Progress: Equatable {
        var done: Int
        var total: Int
        /// The server is reading another book first.
        var waiting: Bool
    }

    /// nil: nothing to show (no scanned pages, done, or no server).
    private(set) var progress: Progress?

    /// A book of the viewer: its library file (nil for a file outside the library) and its bytes.
    struct Book: Sendable {
        var fileName: String?
        var pdf: Data
    }

    @ObservationIgnored private let preparation: any BookPreparation
    @ObservationIgnored private let interval: Duration
    @ObservationIgnored private var task: Task<Void, Never>?

    init(preparation: any BookPreparation, interval: Duration = .seconds(1.5)) {
        self.preparation = preparation
        self.interval = interval
    }

    /// Uploads `books` and follows their OCR. `onLanguage`: a library book's language as the server detected it
    /// (#102; file name, code), once known. `onCopy`: a library book's OCR'd copy (file name, bytes). `onFinish`:
    /// every book is read (or failed, or forgotten) and its copy handed back; not called when stopped.
    func start(_ books: [Book], onLanguage: (@MainActor (String, String) -> Void)? = nil,
               onCopy: @escaping @MainActor (String, Data) -> Void, onFinish: (@MainActor () -> Void)? = nil) {
        task?.cancel()
        progress = nil
        guard preparation.isAvailable, !books.isEmpty else { onFinish?(); return }
        let preparation = preparation
        let interval = interval
        task = Task { [weak self] in
            var pending = books.map { (book: $0, id: BookFile.serverID(fileName: $0.fileName, pdf: $0.pdf)) }
            for b in pending {
                do { try await preparation.upload(b.book.pdf, id: b.id) } catch { await MainActor.run { onFinish?() }; return }
            }
            while !pending.isEmpty, !Task.isCancelled {
                var done = 0, total = 0, waiting = true
                var finished: [Int] = []
                for (i, b) in pending.enumerated() {
                    guard let s = try? await preparation.status(id: b.id) else { finished.append(i); continue }
                    if let language = s.language, let name = b.book.fileName { onLanguage?(name, language) }
                    if s.isWorking {
                        total += max(s.pages, 0)
                        done += min(s.done, s.pages)
                        if s.state != .queued && s.state != .checking { waiting = false }
                        continue
                    }
                    finished.append(i)
                    if s.hasCopy, let name = b.book.fileName, let data = try? await preparation.copy(id: b.id), !Task.isCancelled {
                        onCopy(name, data)
                    }
                }
                for i in finished.reversed() { pending.remove(at: i) }
                guard let self, !Task.isCancelled else { return }
                // Only once there are pages to read: a book whose pages are still being checked shows nothing yet.
                let p: Progress? = total > 0 ? Progress(done: done, total: total, waiting: waiting && done == 0) : nil
                if self.progress != p { self.progress = p }
                if pending.isEmpty { break }
                try? await Task.sleep(for: interval)
            }
            guard !Task.isCancelled else { return }
            self?.progress = nil
            onFinish?()
        }
    }

    func stop() {
        task?.cancel()
        task = nil
        progress = nil
    }

    /// Previews and layout tests: a fixed progress line.
    func show(_ p: Progress?) {
        task?.cancel()
        progress = p
    }
}
