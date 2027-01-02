import XCTest
import AckshuallyCore
@testable import Ackshually

/// A photo with a question (#192): sent with it, kept with it, and back when the question is.
@MainActor
final class QuestionPhotoTests: XCTestCase {
    private var providers: ScriptedProviders!
    private var viewer: ViewerModel!
    private var session: AnswerSession { viewer.session }
    private let photo = QuestionPhoto(jpeg: Data("photo".utf8))
    private let other = QuestionPhoto(jpeg: Data("other".utf8))

    override func setUp() async throws {
        providers = ScriptedProviders()
        viewer = makeViewer(providers)
    }

    private func finish() async {
        providers.provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("done") { session.phase == .done }
    }

    func testGoesWithItsQuestionAndIsNamedInTheNext() async {
        var events: [SessionEvent] = []
        session.onRecord = { events.append($0) }
        session.draftPhotos = [photo, other]
        await ask(viewer, "Can I?", providers.provider)
        XCTAssertEqual(session.draftPhotos, [])
        XCTAssertEqual(providers.provider.requests[0].photos, [photo, other])
        XCTAssertEqual(viewer.navigator.header?.photos, [photo, other])
        await finish()
        XCTAssertEqual(Array(events.prefix(2)), [.photo(photo), .photo(other)])
        guard case .answered(let turn)? = events.last else { return XCTFail("not recorded") }
        XCTAssertEqual(turn.photos, [photo.id, other.id])

        await ask(viewer, "And now?", providers.provider)
        XCTAssertEqual(providers.provider.requests[1].photos, [])
        XCTAssertEqual(providers.provider.requests[1].history.map(\.photos), [[photo.id, other.id]])
    }

    func testStoppingGivesItBackAndRetryingSendsItAgain() async {
        session.draftPhotos = [photo, other]
        await ask(viewer, "Can I?", providers.provider)
        session.stop()
        XCTAssertEqual(session.draftPhotos, [photo, other])
        await ask(viewer, "Can I?", providers.provider)
        providers.provider.fail(URLError(.notConnectedToInternet))
        await until("failed") { if case .failed = session.phase { true } else { false } }
        session.retry()
        await until("asked again") { providers.provider.requests.count == 3 }
        XCTAssertEqual(providers.provider.requests[2].photos, [photo, other])
    }

    func testKeptOnTheDeviceAndGoneWithTheLibrary() {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let storage = InMemoryLibraryStorage(folder: folder)
        SessionsModel(storage: storage).record(.photo(photo), in: UUID(), of: LibraryFixtures.games[0])
        XCTAssertEqual(storage.photo(photo.id), photo.jpeg)
        XCTAssertNil(storage.photo("other"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: folder.appending(path: "Photos/\(photo.id).jpg").path))
    }

    func testAQuestionHasFourAtMostAndNoneTwice() {
        var photos: [QuestionPhoto] = []
        for name in ["a", "a", "b", "c", "d", "e"] { photos.add(QuestionPhoto(jpeg: Data(name.utf8))) }
        XCTAssertEqual(photos, ["a", "b", "c", "d"].map { QuestionPhoto(jpeg: Data($0.utf8)) })
    }

    func testAPastAnswerShowsIt() {
        let turn = SessionTurn(question: "Can I?", photos: [photo.id], answer: battery, rawAssistantText: "", books: [])
        XCTAssertEqual(LiveAnswer(turn).photos, [QuestionPhoto(id: photo.id)])
    }
}
