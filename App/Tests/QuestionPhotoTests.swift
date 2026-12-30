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
        session.draftPhoto = photo
        await ask(viewer, "Can I?", providers.provider)
        XCTAssertNil(session.draftPhoto)
        XCTAssertEqual(providers.provider.requests[0].photo, photo)
        XCTAssertEqual(viewer.navigator.header?.photo, photo)
        await finish()
        XCTAssertEqual(events.first, .photo(photo))
        guard case .answered(let turn)? = events.last else { return XCTFail("not recorded") }
        XCTAssertEqual(turn.photo, photo.id)

        await ask(viewer, "And now?", providers.provider)
        XCTAssertNil(providers.provider.requests[1].photo)
        XCTAssertEqual(providers.provider.requests[1].history.map(\.photo), [photo.id])
    }

    func testStoppingGivesItBackAndRetryingSendsItAgain() async {
        session.draftPhoto = photo
        await ask(viewer, "Can I?", providers.provider)
        session.stop()
        XCTAssertEqual(session.draftPhoto, photo)
        await ask(viewer, "Can I?", providers.provider)
        providers.provider.fail(URLError(.notConnectedToInternet))
        await until("failed") { if case .failed = session.phase { true } else { false } }
        session.retry()
        await until("asked again") { providers.provider.requests.count == 3 }
        XCTAssertEqual(providers.provider.requests[2].photo, photo)
    }

    func testKeptOnTheDeviceAndGoneWithTheLibrary() {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let storage = InMemoryLibraryStorage(folder: folder)
        SessionsModel(storage: storage).record(.photo(photo), gameID: "g", session: UUID())
        XCTAssertEqual(storage.photo(photo.id), photo.jpeg)
        XCTAssertNil(storage.photo("other"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: folder.appending(path: "Photos/\(photo.id).jpg").path))
    }

    func testAPastAnswerShowsIt() {
        let turn = SessionTurn(question: "Can I?", photo: photo.id, answer: battery, rawAssistantText: "", books: [])
        XCTAssertEqual(LiveAnswer(turn).photo, QuestionPhoto(id: photo.id))
    }
}
