import XCTest
import SwiftUI
@testable import Ackshually

/// Which haptic each event plays (#30). The haptics themselves can't be asserted; their triggers can.
@MainActor
final class HapticsTests: XCTestCase {
    /// Hold-to-talk (S3): releasing sends what was said (success); a slide-left release, or a hold where
    /// nothing was heard, cancels (soft impact).
    func testHoldOutcome() {
        XCTAssertEqual(AskController.HoldEnd.Outcome(cancelArmed: false, said: "can I keep energy?"), .sent)
        XCTAssertEqual(AskController.HoldEnd.Outcome(cancelArmed: true, said: "can I keep energy?"), .cancelled)
        XCTAssertEqual(AskController.HoldEnd.Outcome(cancelArmed: false, said: ""), .cancelled)
        XCTAssertEqual(Haptics.holdEnded(.init(outcome: .sent)), .success)
        XCTAssertEqual(Haptics.holdEnded(.init(outcome: .cancelled)), .impact(flexibility: .soft))
        XCTAssertNil(Haptics.holdEnded(nil))
        XCTAssertNotEqual(AskController.HoldEnd(outcome: .sent), AskController.HoldEnd(outcome: .sent),
                          "two sends in a row are two events")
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
