import Foundation
import Synchronization
import AckshuallyCore

/// Where a device keeps its sign-in. Live: the Keychain (`KeychainAccountStorage`); previews and tests: memory.
protocol AccountStorage: Sendable {
    func load() -> SignedIn?
    /// nil forgets it.
    func save(_ signedIn: SignedIn?)
}

/// The account this device is signed in to (#141): asks for codes, signs in and out, and gets the short sessions every
/// request uses (`ServerSessions`). The server can end the sign-in at any time (signed out elsewhere, a changed email);
/// the next session then says so, the device forgets it, and `changes` tells the app, which asks to sign in again.
final class Accounts: Sendable {
    private let client: AuthClient
    private let storage: any AccountStorage
    private let state: Mutex<State>

    private struct State {
        var signedIn: SignedIn?
        var listeners: [UUID: AsyncStream<Account?>.Continuation] = [:]
    }

    init(client: AuthClient, storage: any AccountStorage) {
        self.client = client
        self.storage = storage
        state = Mutex(State(signedIn: storage.load()))
    }

    var account: Account? { state.withLock { $0.signedIn?.account } }

    /// The account now, then after every change.
    var changes: AsyncStream<Account?> {
        AsyncStream(bufferingPolicy: .bufferingNewest(1)) { listener in
            let id = UUID()
            listener.onTermination = { [weak self] _ in self?.state.withLock { $0.listeners[id] = nil } }
            state.withLock {
                $0.listeners[id] = listener
                listener.yield($0.signedIn?.account)
            }
        }
    }

    /// Emails a code if the address has an account (the server doesn't say). Answers the request the code goes with.
    func requestCode(email: String) async throws -> String {
        try await client.requestCode(email: email, language: Locale.preferredLanguages.first.map { String($0.prefix(2)) })
    }

    func signIn(request: String, code: String) async throws {
        set(try await client.signIn(request: request, code: code))
    }

    /// The app was opened from the website, by someone signed in there.
    func signIn(pass: String) async throws {
        set(try await client.signIn(pass: pass))
    }

    /// Everywhere needs the server. This device alone signs out even when the server can't be reached.
    func signOut(everywhere: Bool) async throws {
        guard let current = state.withLock({ $0.signedIn }) else { return }
        do {
            try await client.signOut(current.refreshToken, everywhere: everywhere)
        } catch where !everywhere {}
        end(current)
    }

    /// Erases the account on the server, then signs out.
    func delete() async throws {
        guard let current = state.withLock({ $0.signedIn }) else { return }
        try await client.deleteAccount(session: try await session())
        end(current)
    }

    /// A new short session for the signed-in account.
    func session() async throws -> Session {
        guard let current = state.withLock({ $0.signedIn }) else { throw Self.signedOut }
        do {
            return try await client.refresh(current.refreshToken)
        } catch let e as ClaudeAPIError where e.code == "signed_out" {
            end(current)
            throw e
        }
    }

    private static let signedOut = ClaudeAPIError(status: 401, body: #"{"type":"error","error":{"type":"authentication_error","message":"Signed out","code":"signed_out"}}"#)

    private func set(_ signedIn: SignedIn?) {
        state.withLock {
            $0.signedIn = signedIn
            storage.save(signedIn)
            for l in $0.listeners.values { l.yield(signedIn?.account) }
        }
    }

    /// Forgets `ended`, unless someone signed in again meanwhile.
    private func end(_ ended: SignedIn) {
        guard state.withLock({ $0.signedIn == ended }) else { return }
        set(nil)
    }
}
