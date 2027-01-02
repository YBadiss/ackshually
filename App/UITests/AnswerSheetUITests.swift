import XCTest

/// The answer sheet on screen (S4–S9): the sheet holding still while an answer streams. Its layout (margins,
/// what each detent shows, cards, the verdict cap, branch rows) is checked in-process by `AnswerLayoutTests`;
/// card and branch selection by the model unit tests. The gesture tour (card swipes, peek tap, branch rows,
/// dragging between detents) was removed in #66: it couldn't be made reliable on a loaded Mac.
final class AnswerSheetUITests: UITestCase {
    /// While an answer streams, the sheet stays put: content fills in place. Before the fix the detents
    /// were re-measured on every streamed event, so the sheet shrank under the verdict and grew back each
    /// time (the "panel hides and reappears" bug). This is the one UI test that watches a stream.
    func testSheetStaysPutWhileAnswerStreams() {
        // A slower stream (3×) so the sheet can be sampled many times between events.
        launchSample(["-ask", "what happens to my energy at end of turn if I have the battery", "-rulebook", "YES"], pace: 3)
        let seeRule = app.buttons["seeRule"]
        XCTAssertTrue(seeRule.waitForExistence(timeout: 20), "the short answer first")
        seeRule.tap()
        let sheet = any("answerSheet")
        let close = app.buttons["closeAnswer"]
        XCTAssertTrue(sheet.waitForExistence(timeout: 5))
        let appeared = Date()
        var streaming: [(t: TimeInterval, exists: Bool, top: CGFloat)] = []
        var after: [(exists: Bool, top: CGFloat)] = []
        var doneAt: Date?
        while Date().timeIntervalSince(appeared) < 40 {
            let t = Date().timeIntervalSince(appeared)
            let exists = sheet.exists
            let top = exists ? sheet.frame.minY : .infinity
            // Completion swaps Stop for Close in the same update that may grow the sheet, so a
            // sample only counts as "while streaming" if Close still isn't there after taking it.
            if doneAt == nil, close.exists { doneAt = Date() }
            if let d = doneAt {
                after.append((exists, top))
                if Date().timeIntervalSince(d) > 1.5 { break }
            } else {
                streaming.append((t, exists, top))
            }
        }
        XCTAssertNotNil(doneAt, "the demo answer completes")
        // Skip the presentation animation (the sheet rises once), then it must not move.
        let settled = streaming.filter { $0.t > 1.5 }
        XCTAssertGreaterThan(settled.count, 5, "enough samples while streaming")
        XCTAssertTrue(settled.allSatisfy(\.exists), "the sheet never disappears while streaming")
        let tops = settled.map(\.top)
        let ref = tops.first ?? 0
        XCTAssertTrue(tops.allSatisfy { abs($0 - ref) <= 1 }, "sheet top moved while streaming: \(tops.map { Int($0) })")
        // Once complete it settles once to the finished content (branch rows in, the loading card's
        // reserved height out): one move in one direction, never hidden, no dip and bounce back.
        let path = [ref] + after.map(\.top)
        XCTAssertTrue(after.allSatisfy(\.exists), "the sheet never disappears after completion")
        let steps = zip(path, path.dropFirst()).map { $1 - $0 }.filter { abs($0) > 1 }
        XCTAssertTrue(steps.allSatisfy { $0 > 0 } || steps.allSatisfy { $0 < 0 },
                      "after completion the sheet moves once, one way: \(path.map { Int($0) })")
        shot("streamed-medium")
    }
}
