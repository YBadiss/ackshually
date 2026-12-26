import Foundation
import AckshuallyCore

/// Who suggests which game each picked PDF belongs to (S14). Live: `RulebookSorter` (Claude Haiku) through the
/// ackshually server only, with the route's session (the account, the bundled token or the developer token
/// override); no credential means no suggestions (the user sorts). Unit tests inject `ScriptedSuggestions`.
protocol RulebookSuggestions: Sendable {
    /// False without a server route: the review sheet then shows the files unsorted right away.
    var isAvailable: Bool { get }
    func suggest(_ files: [RulebookSorter.File], games: [RulebookSorter.Game],
                 preferredGameID: String?) async throws -> [RulebookSorter.Suggestion]
}

struct LiveRulebookSuggestions: RulebookSuggestions {
    var credentials: any CredentialAccess

    var isAvailable: Bool { credentials.route != nil }

    func suggest(_ files: [RulebookSorter.File], games: [RulebookSorter.Game],
                 preferredGameID: String?) async throws -> [RulebookSorter.Suggestion] {
        guard let (route, auth) = credentials.routeAuth else { throw CancellationError() }
        return try await RulebookSorter(auth: auth, baseURL: route.url)
            .sort(files, games: games, preferredGameID: preferredGameID)
    }
}
