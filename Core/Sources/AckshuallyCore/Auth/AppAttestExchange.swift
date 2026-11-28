import Foundation

/// The device side of App Attest (`DCAppAttestService` in the app; a fake in tests).
public protocol AppAttestDevice: Sendable {
    /// False in the simulator, on Macs before macOS 27, in most app extensions.
    var isSupported: Bool { get }
    /// A new key in the Secure Enclave; its ID (base64).
    func generateKey() async throws -> String
    /// Apple's attestation object for the key, over `clientDataHash`.
    func attestKey(_ keyID: String, clientDataHash: Data) async throws -> Data
    /// An assertion (CBOR: signature, authenticator data) over `clientDataHash`.
    func generateAssertion(_ keyID: String, clientDataHash: Data) async throws -> Data
}

/// Which App Attest key this install uses, and whether the server has accepted its attestation. Live: the
/// Keychain (the key itself never leaves the Secure Enclave).
public struct AttestKeyState: Codable, Sendable, Equatable {
    public var keyID: String
    public var attested: Bool

    public init(keyID: String, attested: Bool) {
        self.keyID = keyID
        self.attested = attested
    }
}

public protocol AttestKeyStore: Sendable {
    func load() -> AttestKeyState?
    /// nil forgets the key.
    func save(_ state: AttestKeyState?)
}

public enum AppAttestError: Error, Equatable, CustomStringConvertible {
    /// App Attest isn't available here (the simulator, an older Mac).
    case unsupported
    /// The device no longer has the key (a restore to a new device, a reinstall): make a new one.
    case invalidKey

    public var description: String {
        switch self {
        case .unsupported: "App Attest isn't supported on this device"
        case .invalidKey: "the App Attest key is no longer valid"
        }
    }
}

/// App Attest → a session (`POST /v1/auth/apple`): the first time, a new key is generated and attested; after
/// that each exchange is an assertion with the same key. A key the device or the server no longer knows is
/// replaced once; a revoked device (403) and rate limits are errors for the caller.
public struct AppAttestExchange: Sendable {
    public var client: AuthClient
    public var device: any AppAttestDevice
    public var store: any AttestKeyStore

    public init(client: AuthClient, device: any AppAttestDevice, store: any AttestKeyStore) {
        self.client = client
        self.device = device
        self.store = store
    }

    public func exchange() async throws -> Session {
        guard device.isSupported else { throw AppAttestError.unsupported }
        return try await exchange(retries: 1)
    }

    private func exchange(retries: Int) async throws -> Session {
        var state: AttestKeyState
        if let saved = store.load() {
            state = saved
        } else {
            state = AttestKeyState(keyID: try await device.generateKey(), attested: false)
            store.save(state)
        }
        do {
            let challenge = try await client.challenge()
            let hash = AuthClient.clientDataHash(challenge)
            if state.attested {
                let assertion = try await device.generateAssertion(state.keyID, clientDataHash: hash)
                return try await client.apple(keyID: state.keyID, challenge: challenge, assertion: assertion)
            }
            let attestation = try await device.attestKey(state.keyID, clientDataHash: hash)
            let session = try await client.apple(keyID: state.keyID, challenge: challenge, attestation: attestation)
            state.attested = true
            store.save(state)
            return session
        } catch {
            guard retries > 0 else { throw error }
            switch Self.recovery(for: error) {
            case .none: throw error
            case .assert:
                // The server took the attestation but the app didn't hear back: carry on with assertions.
                store.save(AttestKeyState(keyID: state.keyID, attested: true))
            case .newKey:
                store.save(nil)
            }
            return try await exchange(retries: retries - 1)
        }
    }

    enum Recovery { case assert, newKey }

    static func recovery(for error: Error) -> Recovery? {
        if let e = error as? AppAttestError, e == .invalidKey { return .newKey }
        guard let e = error as? ClaudeAPIError else { return nil }
        if e.status == 409 { return .assert }
        if e.status == 401, e.message?.hasPrefix("Unknown key") == true { return .newKey }
        return nil
    }
}
