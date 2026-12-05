import Foundation
import Observation
import AckshuallyCore

/// Settings → Admin (decision 2026-12-05-admin-usage-and-caps): spend per device from the server, and the caps an admin
/// changes (a device's label and daily cap, the default per-device cap, the total cap). Every change answers the new
/// usage, which replaces the shown one.
@MainActor
@Observable
final class AdminModel {
    private(set) var usage: AdminUsage?
    private(set) var isLoading = false
    /// The last refresh's or change's failure, shown over the list until the next one succeeds.
    private(set) var error: String?

    @ObservationIgnored private let admin: any UsageAdministration

    init(admin: any UsageAdministration, usage: AdminUsage? = nil) {
        self.admin = admin
        self.usage = usage
    }

    /// As the server sorts them: most spent today first, then over the week.
    var subjects: [AdminUsage.Subject] { usage?.subjects ?? [] }

    func refresh() async {
        guard admin.isAvailable else { return }
        isLoading = true
        defer { isLoading = false }
        await run { try await self.admin.usage() }
    }

    /// A device's label (empty removes it) and daily cap (nil: back to the default). True when it saved.
    @discardableResult
    func saveSubject(_ subject: String, label: String, capUSD: Double?) async -> Bool {
        let trimmed = label.trimmingCharacters(in: .whitespacesAndNewlines)
        let change = CapsChange(subjects: [.init(subject: subject, dailyCapUSD: capUSD.map { .set($0) } ?? .reset,
                                                 label: trimmed.isEmpty ? .reset : .set(trimmed))])
        return await run { try await self.admin.update(change) }
    }

    /// The default per-device cap (nil: back to the env value).
    @discardableResult
    func setDefaultCap(_ usd: Double?) async -> Bool {
        await run { try await self.admin.update(CapsChange(defaultCapUSD: usd.map { .set($0) } ?? .reset)) }
    }

    /// The total daily cap (nil: back to the env value).
    @discardableResult
    func setTotalCap(_ usd: Double?) async -> Bool {
        await run { try await self.admin.update(CapsChange(totalCapUSD: usd.map { .set($0) } ?? .reset)) }
    }

    private func run(_ work: @escaping () async throws -> AdminUsage) async -> Bool {
        do {
            usage = try await work()
            error = nil
            return true
        } catch is CancellationError {
            return false
        } catch {
            self.error = Self.text(error)
            return false
        }
    }

    static func text(_ error: Error) -> String {
        if let e = error as? ClaudeAPIError {
            if e.status == 403 { return String(localized: "This device isn't an admin.", comment: "Settings › Admin: the server refused (403)") }
            if let m = e.message { return m }
            return String(localized: "The server answered \(e.status).", comment: "Settings › Admin: an HTTP status code")
        }
        if error is URLError { return String(localized: "Couldn't reach the server.", comment: "Settings › Admin: no network") }
        return error.localizedDescription
    }
}
