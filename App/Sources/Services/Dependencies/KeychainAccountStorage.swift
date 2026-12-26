import Foundation
import AckshuallyCore

/// The device's sign-in, in the Keychain through `CredentialStore`.
struct KeychainAccountStorage: AccountStorage {
    func load() -> SignedIn? {
        CredentialStore.signedIn.flatMap { try? JSONDecoder().decode(SignedIn.self, from: Data($0.utf8)) }
    }

    func save(_ signedIn: SignedIn?) {
        CredentialStore.signedIn = signedIn.flatMap { try? JSONEncoder().encode($0) }.map { String(decoding: $0, as: UTF8.self) }
    }
}
