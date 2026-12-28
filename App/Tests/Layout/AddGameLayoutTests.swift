import SwiftUI
import XCTest
import AckshuallyCore
@testable import Ackshually

/// Add a Game (S14): what's on screen at each step, on a small phone too and with large text.
@MainActor
final class AddGameLayoutTests: XCTestCase {
    private var host: HostedView?
    private let small = CGSize(width: 375, height: 667)

    override func tearDown() async throws { host?.close() }

    private func show(_ typeSize: DynamicTypeSize = .large, @ViewBuilder _ content: () -> some View) async -> HostedView {
        host?.close()
        let h = HostedView(size: small, typeSize: typeSize, content)
        host = h
        await h.settle()
        return h
    }

    private func assertOnScreen(_ h: HostedView, _ ids: String..., file: StaticString = #filePath, line: UInt = #line) throws {
        for id in ids {
            let f = try XCTUnwrap(h.frame(id), id, file: file, line: line)
            XCTAssertTrue(h.window.bounds.insetBy(dx: -1, dy: -1).contains(f), "\(id) \(f)", file: file, line: line)
        }
    }

    func testTheFirstStep() async throws {
        let h = await show { AddGameFixtures.screen(AddGameModel(finder: ScriptedFinder())) }
        try assertOnScreen(h, "gameName", "searchGame", "chooseFiles", "scanPages", "addGameCancel")
        let noCamera = await show { AddGameFixtures.screen(AddGameModel(finder: ScriptedFinder()), canScan: false) }
        XCTAssertNil(noCamera.frame("scanPages"))
    }

    func testTheResults() async throws {
        let m = AddGameFixtures.searched()
        while m.search != .done { await Task.yield() }
        let h = await show { AddGameFixtures.screen(m) }
        try assertOnScreen(h, "found-0", "found-1", "found-3", "chooseFiles")
        XCTAssertNil(h.frame("searchingGame"))
        XCTAssertTrue(h.elements.contains { $0.label.contains("shop.example · 1 page") && !$0.label.contains("1 pages") })
    }

    func testNothingMovesUnderAFingerWhileSearching() async throws {
        let h = await show { AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder(AddGameFixtures.found, ends: false))) }
        XCTAssertNotNil(h.frame("searchingGame"))
        XCTAssertNil(h.frame("chooseFiles"))
    }

    func testNothingFoundOrFailed() async throws {
        let none = await show { AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder())) }
        XCTAssertNotNil(none.frame("nothingFound"))
        let failed = await show { AddGameFixtures.screen(AddGameFixtures.searched(ScriptedFinder([], failure: URLError(.timedOut)))) }
        XCTAssertNotNil(failed.frame("addGameError"))
        XCTAssertNil(failed.frame("nothingFound"))
    }

    /// Add stays on screen, whatever the page's height and the text size.
    func testTheFirstPageAndAdd() async throws {
        for typeSize in [DynamicTypeSize.large, .accessibility3] {
            let h = await show(typeSize) {
                NavigationStack {
                    FoundRulebookPage(book: AddGameFixtures.found[0], page: AddGameFixtures.page, isAdding: false, error: "It failed.", onAdd: {})
                }
            }
            try assertOnScreen(h, "addFound", "addGameError")
            let page = try XCTUnwrap(h.frame("firstPage"))
            XCTAssertGreaterThan(page.width, small.width * 0.8, "wide enough to read")
        }
    }
}
