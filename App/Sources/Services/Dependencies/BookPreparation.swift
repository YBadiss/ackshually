import Foundation
import AckshuallyCore

/// The server's side of a book (#56): it is uploaded when its viewer opens, the server OCRs pages without a
/// text layer in the background, and the app shows the progress and keeps the OCR'd copy. Live:
/// `LiveBookPreparation` (`RulebookServer` with the credentials' route); previews and tests: `ScriptedPreparation`.
protocol BookPreparation: Sendable {
    /// False without a server route: nothing is uploaded or shown.
    var isAvailable: Bool { get }
    /// Sends the book unless the server has it; returns its language as the server knows it (nil for a scan not
    /// read yet).
    @discardableResult func upload(_ pdf: Data) async throws -> String?
    /// The book's OCR progress; nil when the server doesn't have it.
    func status(id: String) async throws -> ServerOCRStatus?
    /// The copy with the invisible text layer (once `status` says `hasCopy`).
    func copy(id: String) async throws -> Data
    /// The user removed the book: the server stops reading it.
    func forget(id: String) async
}

struct LiveBookPreparation: BookPreparation {
    var credentials: any CredentialAccess

    private var server: RulebookServer? {
        guard let (route, auth) = credentials.routeAuth else { return nil }
        return RulebookServer(baseURL: route.url, auth: auth)
    }

    var isAvailable: Bool { server != nil }

    func upload(_ pdf: Data) async throws -> String? { try await server?.upload(pdf) }

    func status(id: String) async throws -> ServerOCRStatus? { try await server?.status(id: id) }

    func copy(id: String) async throws -> Data {
        guard let server else { throw CancellationError() }
        return try await server.copy(id: id)
    }

    func forget(id: String) async { try? await server?.forget(id: id) }
}
