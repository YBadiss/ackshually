import Foundation
import AckshuallyCore

/// Lines said by the server's voice, as audio. Live: `LiveSpokenLines`; previews and tests: `NoSpokenLines` or scripted ones.
protocol SpokenLines: Sendable {
    func audio(_ text: String, language: String, voice: VoiceChoice) async throws -> Data
}

struct LiveSpokenLines: SpokenLines {
    var credentials: any CredentialAccess
    /// Past this, the phone's voice speaks: people are waiting.
    static let patience: TimeInterval = 5

    func audio(_ text: String, language: String, voice: VoiceChoice) async throws -> Data {
        guard let (route, auth) = credentials.routeAuth else { throw URLError(.userAuthenticationRequired) }
        return try await RulebookServer(baseURL: route.url, auth: auth, timeout: Self.patience)
            .speech(text, language: language, voice: voice.rawValue)
    }
}
