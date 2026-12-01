import Foundation
import AckshuallyCore

/// What the Find Online sheet (S15) shows for steps 1–3, from the model's state: the title, the one action of the step
/// (Download N; Try Again / Back to Results when every file failed), the status line, and each row's lines. Plain
/// values, so the leaf views and unit tests share them.
struct FindOnlineContent: Equatable {
    var phase: FindOnlineModel.Phase
    var rows: [FindOnlineModel.Row]
    var items: [FindOnlineModel.Item]
    var canSearch: Bool

    @MainActor init(_ model: FindOnlineModel) {
        phase = model.phase
        rows = model.rows
        items = model.items
        canSearch = model.canSearch
    }

    init(phase: FindOnlineModel.Phase, rows: [FindOnlineModel.Row], items: [FindOnlineModel.Item] = [], canSearch: Bool = true) {
        self.phase = phase
        self.rows = rows
        self.items = items
        self.canSearch = canSearch
    }

    /// Steps 3 (and all failed): the files' list instead of the results.
    var isProcessing: Bool { phase == .processing || phase == .allFailed }

    var tickedCount: Int { rows.count { $0.isTicked && $0.book.downloadable } }

    /// Step 1's action is a download icon; this is what VoiceOver says: "Download 3 Books", "Download" (greyed).
    var downloadLabel: String {
        tickedCount == 0 ? String(localized: "Download", comment: "Find Online: the download button (its VoiceOver label with nothing ticked, and the first step chip)")
            : String(localized: "Download \(tickedCount) Books", comment: "Find Online: the download icon's VoiceOver label; the number of ticked books")
    }

    /// Under the title: "3 selected" in step 1 (the count isn't in the icon), "2 of 3 done" while processing.
    var subtitle: String {
        switch phase {
        case .found: tickedCount == 0 ? "" : String(localized: "\(tickedCount) selected", comment: "Find Online subtitle: number of ticked books")
        case .processing:
            String(localized: "\(items.count { $0.result != nil }) of \(items.count) done", comment: "Find Online subtitle while processing: books done of the total")
        default: ""
        }
    }
    var canDownload: Bool { phase == .found && tickedCount > 0 }

    /// "Getting 3 Books", "Getting a Book".
    var processingTitle: String {
        String(localized: "Getting \(items.count) Books", comment: "Find Online title while the server downloads and reads the ticked books")
    }

    /// The line above the results; nil when there's nothing to say.
    var status: String? {
        switch phase {
        case .idle, .confirm: nil
        case .searching(let detail):
            if detail.isEmpty { String(localized: "Searching…", comment: "Find Online status") }
            else if detail.contains(".") && !detail.contains(" ") {
                String(localized: "Reading \(detail)…", comment: "Find Online status: the server reads a web page; the site's domain")
            } else {
                String(localized: "Searching “\(detail)”…", comment: "Find Online status: the web search the server runs")
            }
        case .found:
            rows.isEmpty ? String(localized: "No official rulebooks found. Check the name, or add the PDF yourself.", comment: "Find Online status") : nil
        case .failed(let message): message
        case .processing: String(localized: "Goes on by itself when every file is done.", comment: "Find Online: note under the books being processed")
        case .allFailed:
            items.count == 1 ? String(localized: "It couldn't be added.", comment: "Find Online: the one ticked book failed")
                : String(localized: "None of them could be added.", comment: "Find Online: every ticked book failed")
        }
    }

    var isWorking: Bool {
        switch phase {
        case .searching, .processing: true
        default: false
        }
    }

    var isFailure: Bool {
        switch phase {
        case .failed, .allFailed: true
        default: false
        }
    }

    /// "Core · ledergames.example" / "Add-on · …" / "Link · boardgamegeek.com".
    static func kind(_ book: FoundRulebook) -> String {
        let kind = book.downloadable ? book.role.displayName : String(localized: "Link", comment: "Find Online: a result that is a web page, not a PDF")
        return "\(kind) · \(book.sourceDomain)"
    }

    /// "Oct 2025 · 🇫🇷 French"; nil when neither is known.
    static func version(_ book: FoundRulebook) -> String? {
        let parts = [book.version, book.language.map(LanguageDisplay.label)].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// A step's chip: "Downloading 40%", "Downloaded 6.7 MB", "Shrunk 96 → 18 MB", "Read", "Core".
    static func label(_ step: FindOnlineModel.Step, _ state: FindOnlineModel.StepState) -> String {
        switch (step, state) {
        case (.download, .waiting): String(localized: "Download", comment: "Find Online: the download button (its VoiceOver label with nothing ticked, and the first step chip)")
        case (.download, .working(let f)):
            f.map { String(localized: "Downloading \(Int(($0 * 100).rounded()))%", comment: "Find Online step chip: download progress, in percent") }
                ?? String(localized: "Downloading", comment: "Find Online step chip")
        case (.download, .done(let d)):
            d.map { String(localized: "Downloaded \($0)", comment: "Find Online step chip: the file's size") }
                ?? String(localized: "Downloaded", comment: "Find Online step chip")
        case (.shrink, .waiting): String(localized: "Shrink", comment: "Find Online step chip: waiting to make a big PDF smaller")
        case (.shrink, .working): String(localized: "Shrinking", comment: "Find Online step chip")
        case (.shrink, .done(let d)):
            d.map { String(localized: "Shrunk \($0)", comment: "Find Online step chip: sizes before → after, “96 → 18 MB”") }
                ?? String(localized: "Shrunk", comment: "Find Online step chip")
        case (.shrink, .skipped): String(localized: "Shrink not needed", comment: "Find Online step chip")
        case (.read, .waiting): String(localized: "Read", comment: "Find Online step chip: waiting to read the PDF's pages (imperative, like Download)")
        case (.read, .working): String(localized: "Reading", comment: "Find Online step chip")
        case (.read, .done): String(localized: "Read (done)", defaultValue: "Read", comment: "Find Online step chip: the pages were read (past participle)")
        case (.sort, .waiting): String(localized: "Sort", comment: "Find Online step chip: waiting to tell core rules from add-ons")
        case (.sort, .working): String(localized: "Sorting", comment: "Find Online step chip")
        case (.sort, .done(let d)): d ?? String(localized: "Sorted", comment: "Find Online step chip")
        case (.download, .failed): String(localized: "Download failed", comment: "Find Online step chip")
        case (.shrink, .failed): String(localized: "Shrink failed", comment: "Find Online step chip")
        case (.read, .failed): String(localized: "Read failed", comment: "Find Online step chip")
        case (.sort, .failed): String(localized: "Sort failed", comment: "Find Online step chip")
        case (_, .skipped): "—"
        }
    }
}
