import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// The ask bar (S3), the same everywhere: the camera, the words and the round button, on one line whatever it is doing.
@MainActor
final class AskBarTests: XCTestCase {
    private static let phone = CGSize(width: 375, height: 500)

    private func bar(_ m: AskFixtures.Moment, text: String = "", photos: [QuestionPhoto] = [], typeSize: DynamicTypeSize = .large) async -> HostedView {
        let h = HostedView(size: Self.phone, typeSize: typeSize) { AskFixtures.bar(m, text: text, photos: photos) }
        await h.settle()
        return h
    }

    func testTheButtonNeverMovesAndSaysWhatItDoes() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            var places: [CGRect] = []
            for (moment, text, label) in [(AskFixtures.Moment.ready, "", "Ask out loud"), (.ready, "Can red build here?", "Send"),
                                          (.listening, "", "Done, ask it"), (.checking, "", "Stop"), (.speaking, "", "Stop"),
                                          (.answered, "", "Ask out loud")] {
                let h = await bar(moment, text: text, typeSize: typeSize)
                let talk = try XCTUnwrap(h.element("talk"), "\(moment)")
                XCTAssertEqual(talk.label, label, "\(moment)")
                XCTAssertGreaterThanOrEqual(talk.frame.width, 44)
                places.append(talk.frame)
                h.close()
            }
            for p in places { XCTAssertEqual(p.midX, places[0].midX, accuracy: 1, "\(places)") }
        }
    }

    func testListeningReplacesTheWords() async {
        let h = await bar(.listening)
        defer { h.close() }
        XCTAssertEqual(h.element("listening")?.label, "Let go to ask")
        XCTAssertNil(h.frame("askField"))
    }

    /// They go with the next question, typed or said, so they are in the bar whatever comes next.
    func testThePhotosWaitInTheBar() async throws {
        for moment in [AskFixtures.Moment.ready, .listening] {
            for typeSize in [DynamicTypeSize.large, .accessibility3] {
                let h = await bar(moment, photos: Fixtures.photos, typeSize: typeSize)
                defer { h.close() }
                let photo = try XCTUnwrap(h.frame("questionPhoto")), talk = try XCTUnwrap(h.frame("talk"))
                XCTAssertEqual(photo.width, photo.height, accuracy: 1)
                XCTAssertGreaterThanOrEqual(photo.minX, 0)
                XCTAssertLessThanOrEqual(photo.maxX, talk.minX + 1)
                XCTAssertEqual(h.frame("removePhoto") != nil, moment == .ready)
            }
        }
    }
}
