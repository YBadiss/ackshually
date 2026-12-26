import Foundation
import Observation

/// Settings' state: the answer route and its token override, read from and written to the injected credentials
/// (the Keychain in the app).
@MainActor
@Observable
final class SettingsModel {
    private(set) var status: RouteStatus

    @ObservationIgnored private let credentials: any CredentialAccess

    init(credentials: any CredentialAccess) {
        self.credentials = credentials
        status = credentials.status
    }

    /// nil removes the item.
    func save(_ value: String?, for item: CredentialItem) {
        credentials.save(value, for: item)
        status = credentials.status
    }
}
