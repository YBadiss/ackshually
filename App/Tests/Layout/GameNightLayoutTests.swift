import XCTest
import SwiftUI
@testable import Ackshually

/// Game Night (S18): the button is big, round and whole on every screen and text size, the answer's words are never shown.
@MainActor
final class GameNightLayoutTests: XCTestCase {
    private static let screens = [CGSize(width: 402, height: 874), CGSize(width: 320, height: 568), CGSize(width: 874, height: 402),
                                  CGSize(width: 1024, height: 1366)]

    func testTheButtonIsBigAndNothingRunsOffScreen() async throws {
        for size in Self.screens {
            for type in [DynamicTypeSize.large, .accessibility5] {
                for moment in [GameNightFixtures.Moment.answered, .listening, .photos, .photosAnswered, .photosNext] {
                    let h = HostedView(size: size, typeSize: type) { GameNightFixtures.screen(moment) }
                    defer { h.close() }
                    await h.settle()
                    let what = "\(moment) \(size) \(type)"
                    let talk = try XCTUnwrap(h.frame("talk"), what)
                    XCTAssertGreaterThan(min(talk.width, talk.height), min(size.width, size.height) * 0.35, what)
                    let extra: [String] = switch moment {
                    case .answered: ["sayAgain", "showMe", "addPhoto", "voiceMenu"]
                    case .photosAnswered: (type.isAccessibilitySize ? [] : ["questionPhoto"]) + ["sayAgain", "showMe", "addPhoto", "voiceMenu"]
                    case .photos: ["questionPhoto", "removePhoto", "addPhoto"]
                    case .photosNext: ["questionPhoto", "addPhoto"] + (size.height > 800 && !type.isAccessibilitySize ? ["sayAgain", "showMe"] : [])
                    default: []
                    }
                    let ids = ["talk", "gameNightLines"] + extra
                    let frames = try ids.map { try XCTUnwrap(h.frame($0), "\($0) \(what)") }
                    for (id, f) in zip(ids, frames) {
                        XCTAssertTrue(CGRect(origin: .zero, size: size).insetBy(dx: -1, dy: -1).contains(f), "\(id) \(f) \(what)")
                    }
                    for (id, f) in zip(ids, frames).dropFirst() {
                        XCTAssertFalse(talk.insetBy(dx: 1, dy: 1).intersects(f), "\(id) \(f) over the button \(talk) \(what)")
                    }
                }
            }
        }
    }

    func testThePhotosAndTheTileThatAddsOneAreOneRow() async throws {
        for size in Self.screens {
            let empty = HostedView(size: size) { GameNightFixtures.screen(.ready) }, h = HostedView(size: size) { GameNightFixtures.screen(.photos) }
            defer { empty.close(); h.close() }
            await empty.settle()
            await h.settle()
            let photo = try XCTUnwrap(h.frame("questionPhoto")), add = try XCTUnwrap(h.frame("addPhoto")), before = try XCTUnwrap(empty.frame("addPhoto"))
            XCTAssertEqual(photo.midY, add.midY, accuracy: 1, "\(size)")
            XCTAssertEqual(photo.width, add.width, accuracy: 1, "\(size)")
            XCTAssertEqual(before.midY, add.midY, accuracy: 1, "the tile doesn't move down or up: \(size)")
            XCTAssertLessThan(add.minX - photo.minX, photo.width * 2.5, "\(size)")
        }
    }

    func testTheAnswerIsOnlyHeard() async {
        let viewer = Fixtures.model()
        viewer.openGameNight()
        let h = HostedView(size: Self.screens[0]) { NavigationStack { GameNightScreen(viewer: viewer, ear: SpeechInput(), settings: InMemorySettings()) } }
        defer { h.close() }
        await h.settle()
        XCTAssertNotNil(h.frame("showMe"))
        XCTAssertFalse(h.elements.contains { $0.label.contains(Fixtures.answer.verdict) })
    }
}
