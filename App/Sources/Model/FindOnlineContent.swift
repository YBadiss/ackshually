import Foundation
import AckshuallyCore

/// What the Find Online screen (S15) says, from the model's state: the status line, the Add button, a row's
/// detail lines. Plain values, so the leaf views and unit tests share them.
struct FindOnlineContent: Equatable {
    var phase: FindOnlineModel.Phase
    var rows: [FindOnlineModel.Row]
    var canSearch: Bool
    var canAdd: Bool

    @MainActor init(_ model: FindOnlineModel) {
        phase = model.phase
        rows = model.rows
        canSearch = model.canSearch
        canAdd = model.canAdd
    }

    init(phase: FindOnlineModel.Phase, rows: [FindOnlineModel.Row], canSearch: Bool = true, canAdd: Bool? = nil) {
        self.phase = phase
        self.rows = rows
        self.canSearch = canSearch
        self.canAdd = canAdd ?? rows.contains { $0.isTicked && $0.book.downloadable }
    }

    var tickedCount: Int { rows.count { $0.isTicked && $0.book.downloadable } }

    /// "Add 4", "Add" (nothing ticked).
    var addTitle: String { tickedCount == 0 ? "Add" : "Add \(tickedCount)" }

    /// The line above the results; nil when there's nothing to say.
    var status: String? {
        switch phase {
        case .idle: nil
        case .searching(let detail):
            if detail.isEmpty { "Searching…" }
            else if detail.contains(".") && !detail.contains(" ") { "Reading \(detail)…" }
            else { "Searching “\(detail)”…" }
        case .done: rows.isEmpty ? "No official rulebooks found. Check the name, or add the PDF yourself." : nil
        case .failed(let message): message
        case .downloading: "Downloading…"
        }
    }

    var isWorking: Bool {
        switch phase {
        case .searching, .downloading: true
        default: false
        }
    }

    var isFailure: Bool { if case .failed = phase { true } else { false } }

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
}
