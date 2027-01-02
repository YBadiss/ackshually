import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Rules' ask bar (S3): the camera, the words and the button that sends, on one line.
@MainActor
final class AskBarTests: XCTestCase {
    private func bar(text: String = "", photos: [QuestionPhoto] = [], isReading: Bool = false, typeSize: DynamicTypeSize = .large) async -> HostedView {
        let h = HostedView(size: CGSize(width: 375, height: 500), typeSize: typeSize) { AskFixtures.bar(text: text, photos: photos, isReading: isReading) }
        await h.settle()
        return h
    }

    func testTypedWordsCanBeSentAndNothingMoves() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let empty = await bar(typeSize: typeSize), typed = await bar(text: "Can red build here?", typeSize: typeSize)
            defer { empty.close(); typed.close() }
            let before = try XCTUnwrap(empty.element("sendQuestion")), after = try XCTUnwrap(typed.element("sendQuestion"))
            XCTAssertEqual(before.frame.midX, after.frame.midX, accuracy: 1)
            XCTAssertGreaterThanOrEqual(after.frame.width, 44)
            XCTAssertGreaterThanOrEqual(after.frame.height, 44)
            XCTAssertNil(empty.frame("talk"), "no microphone in Rules")
        }
    }

    /// A new book: it says why it can't be used yet.
    func testItWaitsForTheBookToBeRead() async {
        let h = await bar(isReading: true)
        defer { h.close() }
        XCTAssertTrue(h.elements.contains { $0.label.contains("Reading the rules…") || $0.value.contains("Reading the rules…") }, "\(h.elements)")
    }

    /// Never look stuck: Rules says what is being read and how long is left, as Talk does, above the bar.
    func testRulesSaysHowLongTheReadingTakes() async throws {
        for surface in [AskBar.Surface.glass, .filled] {
            for typeSize in [DynamicTypeSize.large, .accessibility5] {
                let model = Fixtures.readingModel()
                let h = HostedView(size: CGSize(width: 375, height: 700), typeSize: typeSize) { GameAskBar(model: model, surface: surface).themed() }
                defer { h.close() }
                await h.settle()
                XCTAssertEqual(h.element("readingLine")?.label, "283 pages! Let me read it first.")
                XCTAssertEqual(h.element("readingHint")?.label, "About 2 minutes left. Only this once.")
                let note = try XCTUnwrap(h.frame("readingNote")), bar = try XCTUnwrap(h.frame("askBar"))
                XCTAssertLessThanOrEqual(note.maxY, bar.minY)

                if typeSize == .large {
                    for _ in 0..<6 {  // every line it has: the bar and the note hold still
                        model.asking.sayMore()
                        await h.settle()
                        XCTAssertEqual(try XCTUnwrap(h.frame("readingNote")).height, note.height, accuracy: 1, h.element("readingLine")?.label ?? "")
                    }
                }
                model.preparation.show(nil)
                await h.settle()
                XCTAssertNil(h.frame("readingNote"))
            }
        }
    }

    /// A book that couldn't be read says so in the sheet, with Try Again: not here too.
    func testNothingIsSaidAboutABookThatFailed() async {
        let model = Fixtures.readingModel()
        model.preparation.show(.failed(title: "Power Plant Rush"))
        let h = HostedView(size: CGSize(width: 375, height: 700)) { GameAskBar(model: model).themed() }
        defer { h.close() }
        await h.settle()
        XCTAssertNil(h.frame("readingNote"))
    }

    func testThePhotosWaitInTheBar() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let h = await bar(photos: Fixtures.photos, typeSize: typeSize)
            defer { h.close() }
            let photo = try XCTUnwrap(h.frame("questionPhoto")), bar = try XCTUnwrap(h.frame("askBar"))
            XCTAssertEqual(photo.width, photo.height, accuracy: 1)
            XCTAssertTrue(bar.insetBy(dx: -1, dy: -1).contains(photo), "\(photo) \(bar)")
            XCTAssertNotNil(h.frame("removePhoto"))
        }
    }
}
