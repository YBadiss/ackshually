import Foundation
import AckshuallyCore

/// Which App Attest key this install uses (its ID and whether the server accepted its attestation), in the
/// Keychain through `CredentialStore`. The key itself never leaves the Secure Enclave.
struct KeychainAttestKeyStore: AttestKeyStore {
    func load() -> AttestKeyState? {
        CredentialStore.attestKey.flatMap { try? JSONDecoder().decode(AttestKeyState.self, from: Data($0.utf8)) }
    }

    func save(_ state: AttestKeyState?) {
        CredentialStore.attestKey = state.flatMap { try? JSONEncoder().encode($0) }.map { String(decoding: $0, as: UTF8.self) }
    }
}
