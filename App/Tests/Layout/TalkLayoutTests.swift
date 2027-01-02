import XCTest
import SwiftUI
@testable import Ackshually

/// Talk: everything whole and on screen, in every state, on every size and at the largest text.
@MainActor
final class TalkLayoutTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)
    private static let landscape = CGSize(width: 874, height: 402)
    private static let screens = [phone, CGSize(width: 320, height: 568), landscape, CGSize(width: 1024, height: 1366)]

    private func screen(_ m: AskFixtures.Moment, size: CGSize, typeSize: DynamicTypeSize = .large, suggestions: [String] = []) async -> HostedView {
        let h = HostedView(size: size, typeSize: typeSize, safeArea: true) { AskFixtures.screen(m, suggestions: suggestions) }
        await h.settle()
        return h
    }

    func testTheBarAndTheWordsAreWhole() async throws {
        for size in Self.screens {
            for typeSize in [DynamicTypeSize.large, .accessibility5] {
                for moment in AskFixtures.all {
                    let h = await screen(moment, size: size, typeSize: typeSize)
                    defer { h.close() }
                    let what = "\(moment) \(size) \(typeSize)"
                    let bounds = CGRect(origin: .zero, size: size).insetBy(dx: -1, dy: -1)
                    let bar = try XCTUnwrap(h.frame("talkBar"), what)
                    XCTAssertTrue(bounds.contains(bar), "\(bar) \(what)")
                    let message = try XCTUnwrap(h.frame("talkMessage"), what)
                    XCTAssertGreaterThanOrEqual(message.minX, 0, what)
                    XCTAssertLessThanOrEqual(message.maxX, size.width, what)
                    guard typeSize == .large else { continue }  // it scrolls at the largest sizes
                    if size.height > 800 { XCTAssertLessThanOrEqual(message.maxY, bar.minY, what) }
                }
            }
        }
    }

    /// The microphone is big, in the middle (at the side in landscape), and doesn't move whatever it is doing; the camera is by it.
    func testTheMicrophoneStaysInTheMiddle() async throws {
        for size in Self.screens {
            let isLandscape = size == Self.landscape
            var places: [CGRect] = []
            for (moment, label) in [(AskFixtures.Moment.ready, "Ask out loud"), (.listening, "Done, ask it"), (.checking, "Stop"),
                                    (.speaking, "Stop"), (.answered, "Ask out loud")] {
                let h = await screen(moment, size: size)
                defer { h.close() }
                let talk = try XCTUnwrap(h.element("talk"), "\(moment)"), camera = try XCTUnwrap(h.frame("addPhoto"), "\(moment)")
                XCTAssertEqual(talk.label, label, "\(moment)")
                if !isLandscape { XCTAssertEqual(talk.frame.midX, size.width / 2, accuracy: 1, "\(moment) \(size)") }
                places.append(talk.frame)
                XCTAssertGreaterThan(talk.frame.width, 80)
                XCTAssertFalse(camera.intersects(talk.frame))
                XCTAssertGreaterThanOrEqual(camera.width, 44)
                XCTAssertNil(h.frame("askField"), "nothing to type in Talk")
            }
            for p in places { XCTAssertEqual(p.midY, places[0].midY, accuracy: 1, "\(size) \(places)") }
        }
    }

    func testTheSpeakerIsUnderTheShortAnswer() async throws {
        for size in Self.screens {
            let h = await screen(.answered, size: size)
            defer { h.close() }
            let line = try XCTUnwrap(h.frame("shortAnswer"), "\(size)"), say = try XCTUnwrap(h.frame("say"), "\(size)")
            XCTAssertGreaterThan(say.midY, line.maxY, "\(size)")
            XCTAssertFalse(try XCTUnwrap(h.frame("talkBar")).intersects(say), "whole, not scrolled away: \(size)")
        }
    }

    /// A new book is read before its first question: how many pages, how long, and what to do if it couldn't be.
    func testReadingANewBook() async throws {
        let reading = await screen(.reading, size: Self.phone)
        defer { reading.close() }
        XCTAssertEqual(reading.element("readingLine")?.label, "283 pages! Let me read it first.")
        XCTAssertEqual(reading.element("readingHint")?.label, "About 2 minutes left. Only this once.")
        let failed = await screen(.unreadable, size: Self.phone)
        defer { failed.close() }
        XCTAssertEqual(failed.element("readingLine")?.label, "I couldn't read “Power Plant Rush”.")
        XCTAssertTrue(failed.elements.contains { $0.label == "Try Again" })
    }

    func testTheSameThreeButtonsOnTop() async throws {
        for moment in [AskFixtures.Moment.ready, .answered] {
            let h = await screen(moment, size: Self.phone)
            defer { h.close() }
            let xs = try ["switchMode", "questions", "gameSettings"].map { try XCTUnwrap(h.frame($0), $0).midX }
            XCTAssertEqual(xs, xs.sorted())
        }
    }

    func testChessSuggestsQuestions() async {
        let h = await screen(.ready, size: Self.phone, suggestions: LibraryFixtures.chess.questionsToTry(after: .init(gameID: "x")))
        defer { h.close() }
        XCTAssertEqual(h.frames("starterQuestion").count, 3)
    }
}
