import XCTest
import SwiftUI
@testable import Ackshually

/// Which haptic each event plays (#30). The haptics themselves can't be asserted; their triggers can.
@MainActor
final class HapticsTests: XCTestCase {
    /// Asking: a knock when the microphone goes on, a success when the question leaves, nothing for what follows.
    func testAsking() {
        XCTAssertEqual(Haptics.asking(from: .ready, to: .listening(tapToSend: false)), .impact(weight: .medium))
        XCTAssertNil(Haptics.asking(from: .listening(tapToSend: false), to: .listening(tapToSend: true)), "the same microphone")
        XCTAssertEqual(Haptics.asking(from: .listening(tapToSend: false), to: .checking), .success)
        XCTAssertNil(Haptics.asking(from: .checking, to: .speaking))
        XCTAssertNil(Haptics.asking(from: .speaking, to: .answered))
        XCTAssertEqual(Haptics.asking(from: .reading(.underway(pages: 9, seconds: nil)), to: .ready), .success, "the book is read")
        XCTAssertNil(Haptics.asking(from: .answered, to: .ready))
        XCTAssertEqual(Haptics.asking(from: .checking, to: .failed(AnswerFailure(message: "No."))), .error)
    }

    /// The answer arriving (S4): success when the verdict lands after the wait, error on a failure; nothing when
    /// an answer is shown again (reopening, switching branch) or cleared.
    func testAnswerArrivingAndFailing() {
        let failure = HeaderContent.State.failed(AnswerFailure(message: "Daily limit reached.", opensSettings: false))
        XCTAssertEqual(Haptics.answer(from: .arriving, to: .answered), .success)
        XCTAssertEqual(Haptics.answer(from: .arriving, to: failure), .error)
        XCTAssertEqual(Haptics.answer(from: nil, to: failure), .error)
        XCTAssertNil(Haptics.answer(from: nil, to: .answered), "a stored answer shown again")
        XCTAssertNil(Haptics.answer(from: .answered, to: .answered))
        XCTAssertNil(Haptics.answer(from: .answered, to: nil))
        XCTAssertNil(Haptics.answer(from: nil, to: .arriving))
    }

    /// Step cards (S5/S6): a tick when the shelf snaps from one card to another; not when the first card
    /// appears or the loading card is replaced while streaming.
    func testCardSnap() {
        XCTAssertTrue(Haptics.cardSnapped(from: .step(0), to: .step(1)))
        XCTAssertTrue(Haptics.cardSnapped(from: .branch(0), to: .step(0)))
        XCTAssertFalse(Haptics.cardSnapped(from: nil, to: .step(0)))
        XCTAssertFalse(Haptics.cardSnapped(from: .loading, to: .step(1)))
        XCTAssertFalse(Haptics.cardSnapped(from: .step(0), to: .loading))
        XCTAssertFalse(Haptics.cardSnapped(from: .step(0), to: nil))
    }
}
