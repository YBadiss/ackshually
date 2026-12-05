import Foundation
import AckshuallyCore

/// The server's admin routes (decision 2026-12-05-admin-usage-and-caps): spend per device and the daily caps. Live:
/// `AdminClient` with the credentials' route; previews and tests: `ScriptedAdministration`.
protocol UsageAdministration: Sendable {
    /// False without a server route.
    var isAvailable: Bool { get }
    func usage() async throws -> AdminUsage
    /// Applies the change; answers the usage after it.
    func update(_ change: CapsChange) async throws -> AdminUsage
}

struct LiveUsageAdministration: UsageAdministration {
    var credentials: any CredentialAccess

    private var client: AdminClient? {
        guard let (route, auth) = credentials.routeAuth else { return nil }
        return AdminClient(baseURL: route.url, auth: auth)
    }

    var isAvailable: Bool { credentials.route != nil }

    func usage() async throws -> AdminUsage {
        guard let client else { throw CancellationError() }
        return try await client.usage()
    }

    func update(_ change: CapsChange) async throws -> AdminUsage {
        guard let client else { throw CancellationError() }
        return try await client.update(change)
    }
}
