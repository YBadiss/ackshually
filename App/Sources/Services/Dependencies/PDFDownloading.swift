import Foundation

/// A rulebook PDF from a link (Paste a Link, or Add to My Games in the in-app browser), downloaded on the device:
/// no server cost, and the server never fetches a URL a user typed. Live: `URLSessionPDFDownloader`; previews and
/// tests: `ScriptedDownloader`.
protocol PDFDownloading: Sendable {
    /// Downloads `url` into a temporary `.pdf` file and returns it; `progress` gets 0…1 when the site gives a size.
    /// Throws `PDFDownloadError` (or `CancellationError`).
    func download(_ url: URL, progress: @escaping @Sendable (Double) -> Void) async throws -> URL
}

/// Why a link gave no PDF.
enum PDFDownloadError: Error, Equatable {
    /// The page is a web page (or anything else), not the PDF itself.
    case notPDF
    /// Over the upload cap (the server takes up to 150 MB).
    case tooBig(maxMB: Int)
    /// The site answered with this HTTP status.
    case site(status: Int)
    /// No connection, a timeout, a name that doesn't resolve.
    case unreachable
}

struct URLSessionPDFDownloader: PDFDownloading {
    /// The server's upload cap (`client_max_body_size` in nginx).
    static let maxBytes: Int64 = 150 * 1024 * 1024

    func download(_ url: URL, progress: @escaping @Sendable (Double) -> Void) async throws -> URL {
        var request = URLRequest(url: url, timeoutInterval: 60)
        request.setValue("application/pdf,*/*;q=0.8", forHTTPHeaderField: "accept")
        let observer = ProgressDelegate(maxBytes: Self.maxBytes, progress: progress)
        let tooBig = PDFDownloadError.tooBig(maxMB: Int(Self.maxBytes / 1024 / 1024))
        let (file, response): (URL, URLResponse)
        do {
            (file, response) = try await URLSession.shared.download(for: request, delegate: observer)
        } catch where observer.stoppedTooBig {
            throw tooBig
        } catch is CancellationError {
            throw CancellationError()
        } catch let e as URLError where e.code == .cancelled {
            throw CancellationError()
        } catch {
            throw PDFDownloadError.unreachable
        }
        defer { try? FileManager.default.removeItem(at: file) }
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw PDFDownloadError.site(status: http.statusCode)
        }
        let size = (try? FileManager.default.attributesOfItem(atPath: file.path)[.size] as? Int64) ?? 0
        guard size <= Self.maxBytes else { throw tooBig }
        guard Self.startsAsPDF(file) else { throw PDFDownloadError.notPDF }
        return try Self.keep(file, named: response.suggestedFilename ?? url.lastPathComponent)
    }

    /// A PDF's header is within its first 1,024 bytes.
    static func startsAsPDF(_ file: URL) -> Bool {
        guard let handle = try? FileHandle(forReadingFrom: file) else { return false }
        defer { try? handle.close() }
        let head = (try? handle.read(upToCount: 1024)) ?? Data()
        return head.range(of: Data("%PDF-".utf8)) != nil
    }

    /// Moves the download to its own folder under its name (the review titles a book from it when the PDF has no title).
    static func keep(_ file: URL, named name: String) throws -> URL {
        let folder = URL.temporaryDirectory.appending(path: "Links/\(UUID().uuidString)", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var base = (name as NSString).deletingPathExtension.trimmingCharacters(in: .whitespaces)
        if base.isEmpty || base == "/" { base = "Rulebook" }
        let target = folder.appending(path: base + ".pdf")
        try FileManager.default.moveItem(at: file, to: target)
        return target
    }

    /// Reports the download's progress (the task's `Progress`), for the Downloading bar, and stops a download that
    /// goes over the cap (announced or as it arrives) instead of fetching all of it.
    private final class ProgressDelegate: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
        let maxBytes: Int64
        let progress: @Sendable (Double) -> Void
        private let lock = NSLock()
        private var observation: NSKeyValueObservation?
        private var tooBig = false

        var stoppedTooBig: Bool { lock.withLock { tooBig } }

        init(maxBytes: Int64, progress: @escaping @Sendable (Double) -> Void) {
            self.maxBytes = maxBytes
            self.progress = progress
        }

        func urlSession(_ session: URLSession, didCreateTask task: URLSessionTask) {
            let obs = task.progress.observe(\.completedUnitCount) { [weak self, weak task] p, _ in
                guard let self, let task else { return }
                if task.countOfBytesExpectedToReceive > self.maxBytes || task.countOfBytesReceived > self.maxBytes {
                    self.lock.withLock { self.tooBig = true }
                    task.cancel()
                } else if p.totalUnitCount > 0 {
                    self.progress(p.fractionCompleted)
                }
            }
            lock.withLock { observation = obs }
        }
    }
}
