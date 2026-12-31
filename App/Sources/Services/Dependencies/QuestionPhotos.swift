import Foundation
import AckshuallyCore

/// The photos of earlier questions, by id. Live: `LiveQuestionPhotos`; previews and tests: `StoredQuestionPhotos`.
protocol QuestionPhotos: Sendable {
    func jpeg(_ id: String) async -> Data?
}

/// The one on this device, else the account's on the server, which then stays here.
struct LiveQuestionPhotos: QuestionPhotos {
    var storage: any LibraryStorage
    var credentials: any CredentialAccess

    func jpeg(_ id: String) async -> Data? {
        if let jpeg = storage.photo(id) { return jpeg }
        guard let (route, auth) = credentials.routeAuth,
              let jpeg = try? await RulebookServer(baseURL: route.url, auth: auth, timeout: 30).photo(id: id) else { return nil }
        let photo = QuestionPhoto(jpeg: jpeg)
        guard photo.id == id else { return nil }
        storage.keep(photo)
        return jpeg
    }
}

struct StoredQuestionPhotos: QuestionPhotos {
    var storage: any LibraryStorage
    func jpeg(_ id: String) async -> Data? { storage.photo(id) }
}
