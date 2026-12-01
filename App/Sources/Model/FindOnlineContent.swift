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
        switch tickedCount {
        case 0: "Download"
        case 1: "Download a Book"
        default: "Download \(tickedCount) Books"
        }
    }

    /// Under the title: "3 selected" in step 1 (the count isn't in the icon), "2 of 3 done" while processing.
    var subtitle: String {
        switch phase {
        case .found: tickedCount == 0 ? "" : "\(tickedCount) selected"
        case .processing: "\(items.count { $0.result != nil }) of \(items.count) done"
        default: ""
        }
    }
    var canDownload: Bool { phase == .found && tickedCount > 0 }

    /// "Getting 3 Books", "Getting a Book".
    var processingTitle: String { items.count == 1 ? "Getting a Book" : "Getting \(items.count) Books" }

    /// The line above the results; nil when there's nothing to say.
    var status: String? {
        switch phase {
        case .idle, .confirm: nil
        case .searching(let detail):
            if detail.isEmpty { "Searching…" }
            else if detail.contains(".") && !detail.contains(" ") { "Reading \(detail)…" }
            else { "Searching “\(detail)”…" }
        case .found: rows.isEmpty ? "No official rulebooks found. Check the name, or add the PDF yourself." : nil
        case .failed(let message): message
        case .processing: "Goes on by itself when every file is done."
        case .allFailed: items.count == 1 ? "It couldn't be added." : "None of them could be added."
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
        let kind = book.downloadable ? (book.role == .core ? "Core" : "Add-on") : "Link"
        return "\(kind) · \(book.sourceDomain)"
    }

    /// "Oct 2025 · EN"; nil when neither is known.
    static func version(_ book: FoundRulebook) -> String? {
        let parts = [book.version, book.language?.uppercased()].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    /// A step's chip: "Downloading 40%", "Downloaded 6.7 MB", "Shrunk 96 → 18 MB", "Read", "Core".
    static func label(_ step: FindOnlineModel.Step, _ state: FindOnlineModel.StepState) -> String {
        switch (step, state) {
        case (.download, .waiting): "Download"
        case (.download, .working(let f)): f.map { "Downloading \(Int(($0 * 100).rounded()))%" } ?? "Downloading"
        case (.download, .done(let d)): ["Downloaded", d].compactMap { $0 }.joined(separator: " ")
        case (.shrink, .waiting): "Shrink"
        case (.shrink, .working): "Shrinking"
        case (.shrink, .done(let d)): ["Shrunk", d].compactMap { $0 }.joined(separator: " ")
        case (.shrink, .skipped): "Shrink not needed"
        case (.read, .waiting): "Read"
        case (.read, .working): "Reading"
        case (.read, .done): "Read"
        case (.sort, .waiting): "Sort"
        case (.sort, .working): "Sorting"
        case (.sort, .done(let d)): d ?? "Sorted"
        case (_, .failed): "\(step.rawValue.capitalized) failed"
        case (_, .skipped): "—"
        }
    }
}
