import XCTest
import SwiftUI
@testable import Ackshually

/// The ask screen: everything whole and on screen, in every state, on every size and at the largest text.
@MainActor
final class AskScreenLayoutTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)
    private static let screens = [phone, CGSize(width: 320, height: 568), CGSize(width: 874, height: 402), CGSize(width: 1024, height: 1366)]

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
                    let bar = try XCTUnwrap(h.frame("askBar"), what)
                    XCTAssertTrue(bounds.contains(bar), "\(bar) \(what)")
                    let message = try XCTUnwrap(h.frame("askMessage"), what)
                    XCTAssertGreaterThanOrEqual(message.minX, 0, what)
                    XCTAssertLessThanOrEqual(message.maxX, size.width, what)
                    guard typeSize == .large else { continue }  // it scrolls at the largest sizes
                    if size.height > 800 { XCTAssertLessThanOrEqual(message.maxY, bar.minY, what) }
                }
            }
        }
    }

    /// Ready, then answered: one tap from the rule, without looking for it.
    func testSeeTheRuleIsUnderTheShortAnswer() async throws {
        for size in Self.screens {
            let h = await screen(.answered, size: size)
            defer { h.close() }
            let line = try XCTUnwrap(h.frame("shortAnswer"), "\(size)"), rule = try XCTUnwrap(h.element("seeRule"), "\(size)")
            XCTAssertEqual(rule.label, "See the Rule · p.3")
            XCTAssertGreaterThanOrEqual(rule.frame.minY, line.maxY - 1, "\(size)")
            XCTAssertGreaterThanOrEqual(rule.frame.height, 44, "\(size)")
        }
        let more = await screen(.needsMore, size: Self.phone)
        defer { more.close() }
        XCTAssertNil(more.frame("seeRule"), "nothing to see: it asks for what's missing")
    }

    func testTheSameThreeButtonsOnTop() async throws {
        for moment in [AskFixtures.Moment.ready, .answered] {
            let h = await screen(moment, size: Self.phone)
            defer { h.close() }
            let xs = try ["rulebook", "questions", "gameSettings"].map { try XCTUnwrap(h.frame($0), $0).midX }
            XCTAssertEqual(xs, xs.sorted())
        }
    }

    func testChessSuggestsQuestions() async {
        let h = await screen(.ready, size: Self.phone, suggestions: LibraryFixtures.chess.questionsToTry(after: .init(gameID: "x")))
        defer { h.close() }
        XCTAssertEqual(h.frames("starterQuestion").count, 3)
    }
}
