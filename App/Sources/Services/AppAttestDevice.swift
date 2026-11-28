import Foundation
import DeviceCheck
import AckshuallyCore

/// App Attest on this device (`DCAppAttestService`): the key lives in the Secure Enclave. Not supported in the
/// simulator, so simulator builds use a developer token (`AnswerRoute.resolve`). Previews and unit tests use
/// `UnsupportedAttestDevice` or a scripted fake.
struct LiveAppAttestDevice: AppAttestDevice {
    private var service: DCAppAttestService { .shared }

    var isSupported: Bool {
        #if DEBUG
        // UI tests and `-noAttest YES`: behave like the simulator on a device too.
        if UserDefaults.standard.bool(forKey: "noAttest") || UserDefaults.standard.bool(forKey: "isolatedCredentials") { return false }
        #endif
        return service.isSupported
    }

    func generateKey() async throws -> String {
        try await mapped { try await service.generateKey() }
    }

    func attestKey(_ keyID: String, clientDataHash: Data) async throws -> Data {
        try await mapped { try await service.attestKey(keyID, clientDataHash: clientDataHash) }
    }

    func generateAssertion(_ keyID: String, clientDataHash: Data) async throws -> Data {
        try await mapped { try await service.generateAssertion(keyID, clientDataHash: clientDataHash) }
    }

    /// `DCError.invalidKey` (the key is gone: a restore to another device, a reinstall) → Core's, so the
    /// exchange makes a new key.
    private func mapped<T>(_ body: () async throws -> T) async throws -> T {
        do {
            return try await body()
        } catch let e as DCError where e.code == .invalidKey {
            throw AppAttestError.invalidKey
        }
    }
}

/// No App Attest (previews, unit tests, the simulator's stand-in).
struct UnsupportedAttestDevice: AppAttestDevice {
    var isSupported: Bool { false }
    func generateKey() async throws -> String { throw AppAttestError.unsupported }
    func attestKey(_ keyID: String, clientDataHash: Data) async throws -> Data { throw AppAttestError.unsupported }
    func generateAssertion(_ keyID: String, clientDataHash: Data) async throws -> Data { throw AppAttestError.unsupported }
}
