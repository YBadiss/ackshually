import Foundation
import Synchronization
import AckshuallyCore

// Admin (decision 2026-12-05-admin-usage-and-caps) for previews and tests: a usage report shaped like the server's,
// and a scripted server that applies changes to it.

extension Fixtures {
    nonisolated static let adminOwner = AdminUsage.Subject(
        subject: "user:6f1d2c3b-0000-4000-8000-000000000001", label: "Sam", email: "sam@example.com", platform: "ios",
        firstSeen: "2026-11-29T00:01:18.860Z", lastSeen: "2026-12-05T12:39:52.917Z",
        today: .init(usd: 5.01, requests: 63), week: .init(usd: 10.93, requests: 88), capUSD: 5)
    nonisolated static let adminFriend = AdminUsage.Subject(
        subject: "user:6f1d2c3b-0000-4000-8000-000000000002", email: "ann@example.com", platform: "ios",
        firstSeen: "2026-12-01T18:20:00.000Z", lastSeen: "2026-12-05T09:02:00.000Z",
        today: .init(usd: 0.42, requests: 6), week: .init(usd: 1.87, requests: 21), capUSD: 2, capOverride: true)
    nonisolated static let adminNew = AdminUsage.Subject(
        subject: "device:b4cac9cb5f3b", platform: "ios", firstSeen: "2026-12-04T20:00:00.000Z",
        lastSeen: "2026-12-04T20:05:00.000Z", today: .init(usd: 0, requests: 0), week: .init(usd: 0.12, requests: 1), capUSD: 5)
    nonisolated static let adminServer = AdminUsage.Subject(
        subject: "server:index", today: .init(usd: 0, requests: 0), week: .init(usd: 0.13, requests: 12), capUSD: nil)

    nonisolated static let adminUsage = AdminUsage(
        day: "2026-12-05", total: .init(usd: 20, envUSD: 20, todayUSD: 5.43), defaultCap: .init(usd: 5, envUSD: 5),
        devCapUSD: 1, maxCapUSD: 100, subjects: [adminOwner, adminFriend, adminNew, adminServer])
}

/// The admin routes for previews and tests: `usage` (or `failure`) after an optional delay; `update` applies the change
/// like the server does and records it.
final class ScriptedAdministration: UsageAdministration, @unchecked Sendable {
    let isAvailable: Bool
    let failure: (any Error & Sendable)?
    let delay: Duration
    private let state: Mutex<(usage: AdminUsage, changes: [CapsChange])>

    init(available: Bool = true, usage: AdminUsage = Fixtures.adminUsage, failure: (any Error & Sendable)? = nil,
         delay: Duration = .zero) {
        isAvailable = available
        self.failure = failure
        self.delay = delay
        state = Mutex((usage, []))
    }

    var changes: [CapsChange] { state.withLock { $0.changes } }
    var current: AdminUsage { state.withLock { $0.usage } }

    func usage() async throws -> AdminUsage {
        if delay > .zero { try await Task.sleep(for: delay) }
        if let failure { throw failure }
        return current
    }

    func update(_ change: CapsChange) async throws -> AdminUsage {
        if delay > .zero { try await Task.sleep(for: delay) }
        if let failure { throw failure }
        return state.withLock { s in
            s.changes.append(change)
            var u = s.usage
            switch change.defaultCapUSD {
            case .set(let v): u.defaultCap.usd = v; u.defaultCap.override = true
            case .reset: u.defaultCap.usd = u.defaultCap.envUSD; u.defaultCap.override = false
            case nil: break
            }
            switch change.totalCapUSD {
            case .set(let v): u.total.usd = v; u.total.override = true
            case .reset: u.total.usd = u.total.envUSD; u.total.override = false
            case nil: break
            }
            for c in change.subjects {
                guard let i = u.subjects.firstIndex(where: { $0.subject == c.subject }) else { continue }
                switch c.dailyCapUSD {
                case .set(let v): u.subjects[i].capUSD = v; u.subjects[i].capOverride = true
                case .reset: u.subjects[i].capOverride = false
                case nil: break
                }
                switch c.label {
                case .set(let l): u.subjects[i].label = l.isEmpty ? nil : l
                case .reset: u.subjects[i].label = nil
                case nil: break
                }
            }
            for i in u.subjects.indices where !u.subjects[i].capOverride && u.subjects[i].capUSD != nil {
                u.subjects[i].capUSD = u.defaultCap.usd
            }
            s.usage = u
            return u
        }
    }
}
