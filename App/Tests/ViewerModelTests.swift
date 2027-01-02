import XCTest
import AckshuallyCore
@testable import Ackshually

/// Cards, branches, "More", the quote pager, highlights and the sheet rule, on one viewer session.
@MainActor
final class ViewerModelTests: XCTestCase {
    private var providers = ScriptedProviders()
    private var placer = CountingPlacer()
    private var viewer: ViewerModel!
    private var provider: ScriptedProvider { providers.provider }

    override func setUp() async throws {
        providers = ScriptedProviders()
        placer = CountingPlacer()
        viewer = makeViewer(providers, placer: placer)
    }

    private func presented() -> ViewerModel {
        viewer.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        return viewer
    }

    // MARK: Cards

    func testReaderOnLoadingCardMovesToTheNewStep() async {
        await ask(viewer, batteryQuestion, provider)
        provider.send(.firstToken, .verdict(battery.verdict), .step(index: 0, battery.steps[0]))
        await until { viewer.navigator.cards == [.step(0), .loading] }
        viewer.navigator.cardID = .loading  // swiped onto the placeholder
        provider.send(.step(index: 1, battery.steps[1]))
        await until("step 2") { viewer.session.answer?.steps.count == 2 }
        XCTAssertEqual(viewer.navigator.cardID, .step(1))
        // A reader on step 1 stays there while later steps arrive.
        viewer.navigator.select(.step(0))
        provider.send(.step(index: 2, battery.steps[2]))
        await until { viewer.session.answer?.steps.count == 3 }
        XCTAssertEqual(viewer.navigator.cardID, .step(0))
    }

    func testCardItemsAndStepRows() {
        let m = presented()
        XCTAssertEqual(m.navigator.cardItems.map(\.id), [.step(0), .step(1), .step(2)])
        XCTAssertEqual(m.navigator.cardItems[1].content,
                       .step(number: 2, title: "Battery exception", pages: [.page(4)], text: battery.steps[1].text, figure: false))
        XCTAssertEqual(m.navigator.stepRows.map(\.title), ["General rule", "Battery exception", "What's left over"])
        XCTAssertEqual(m.navigator.stepRows[2].pages, [.page(3), .page(4)], "sorted")
    }

    func testBranchSelectionSwitchesCardsHeaderAndRows() {
        let m = presented()
        m.navigator.select(.step(2))
        m.navigator.selectBranch(0)
        XCTAssertEqual(m.navigator.cards, [.branchStep(branch: 0, step: 0)])
        XCTAssertEqual(m.navigator.cardID, .branchStep(branch: 0, step: 0))
        XCTAssertEqual(m.navigator.header?.verdict, "Discard all 3.")
        XCTAssertEqual(m.navigator.header?.condition, "Without a Battery")
        XCTAssertEqual(m.navigator.header?.pages, [.page(3)])
        XCTAssertEqual(m.navigator.branchRows.map(\.isActive), [true])
        XCTAssertEqual(m.navigator.stepRows.count, 1)
        m.navigator.selectRow(0)
        XCTAssertEqual(m.navigator.cardID, .branchStep(branch: 0, step: 0), "a row picks that step of the branch")

        m.navigator.selectBranch(nil)  // Main Answer
        XCTAssertEqual(m.navigator.cards.count, 3)
        XCTAssertEqual(m.navigator.cardID, .step(0))
        XCTAssertEqual(m.navigator.header?.verdict, battery.verdict)
    }

    func testBranchWithoutStepsIsOneCard() {
        var a = battery
        a.branches = [Branch(condition: "Two Batteries", verdict: "Keep all 3.")]
        viewer.present(LiveAnswer(question: "q", answer: a), phase: .done)
        viewer.navigator.selectBranch(0)
        XCTAssertEqual(viewer.navigator.cardItems.map(\.content), [.branch(condition: "Two Batteries", verdict: "Keep all 3.")])
    }

    func testMoreOpensTheExpandedDetentAtThatStep() {
        let m = presented()
        XCTAssertEqual(m.detent, .medium)
        m.showMore(.step(1))
        XCTAssertEqual(m.detent, .expanded)
        XCTAssertEqual(m.navigator.expandedRow, 1)
        XCTAssertEqual(m.navigator.cardID, .step(1))
        m.navigator.clearExpandedRow()
        XCTAssertNil(m.navigator.expandedRow)
    }

    // MARK: PDF and evidence

    func testQuotePagerCyclesTheStepsPassages() {
        let m = presented()
        m.navigator.selectStep(2)  // two passages
        XCTAssertEqual(m.navigator.evidenceIndex, 0)
        XCTAssertEqual(m.pdfFocus.focus?.highlight.page, 4)
        m.pdfFocus.userMovedPDF = true
        m.nextEvidence()
        XCTAssertEqual(m.navigator.evidenceIndex, 1)
        XCTAssertEqual(m.pdfFocus.focus?.highlight.page, 3, "the PDF follows the quote")
        XCTAssertFalse(m.pdfFocus.userMovedPDF)
        m.nextEvidence()
        XCTAssertEqual(m.navigator.evidenceIndex, 0, "wraps")
        m.navigator.selectStep(0)  // one passage: the pager does nothing
        let token = m.pdfFocus.focus?.token
        m.nextEvidence()
        XCTAssertEqual(m.navigator.evidenceIndex, 0)
        XCTAssertEqual(m.pdfFocus.focus?.token, token)
    }

    func testDoubleTapZoomAndBackToEvidence() {
        let m = presented()
        XCTAssertEqual(m.pdfFocus.focus?.zoom, .evidence)
        m.toggleZoom()
        XCTAssertEqual(m.pdfFocus.focus?.zoom, .page)
        m.toggleZoom()
        XCTAssertEqual(m.pdfFocus.focus?.zoom, .evidence)
        m.pdfFocus.userMovedPDF = true
        let token = m.pdfFocus.focus?.token ?? 0
        m.visibleAreaChanged()
        XCTAssertEqual(m.pdfFocus.focus?.token, token, "no re-centre while the reader inspects")
        m.toggleZoom()
        XCTAssertFalse(m.pdfFocus.userMovedPDF)
        XCTAssertEqual(m.pdfFocus.focus?.zoom, .evidence, "after a move, double-tap goes back to the evidence")
        XCTAssertGreaterThan(m.pdfFocus.focus?.token ?? 0, token)
    }

    /// The server's engine places every quote it streams: shown as sent, nothing matched on the device.
    func testServerHighlightsAreUsedWithoutLocalMatching() async {
        await ask(viewer, batteryQuestion, provider)
        provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("done") { viewer.session.phase == .done }
        let all = battery.steps.flatMap(\.evidence) + battery.branches.flatMap(\.steps).flatMap(\.evidence)
        await until("placed") { all.allSatisfy { viewer.highlights[$0] != nil } }
        for e in all { XCTAssertEqual(placer.count(e), 0, "matched on the device: \(e.quote ?? "")") }
        viewer.navigator.selectStep(1)
        viewer.navigator.selectStep(0)
        for e in all { XCTAssertEqual(placer.count(e), 0, e.quote ?? "") }
        let first = battery.steps[0].evidence[0]
        XCTAssertEqual(viewer.highlights[first]?.kind, .words([NormalizedBox(x: 0.1, y: 0.2, w: 0.6, h: 0.03)]))
        XCTAssertEqual(viewer.highlights[first]?.match.result, .matched)
        XCTAssertEqual(viewer.pdfFocus.focus?.highlight.page, first.page)
    }

    /// The server's placement wins over a local one that finishes after it (a card shown early, a past answer).
    func testServerPlacementWinsOverALateLocalOne() async {
        let e = battery.steps[0].evidence[0]
        let store = HighlightStore(place: { _ in Highlight(page: 1, kind: .wholePage) })
        store.resolve(e)
        store.record(e, outcome: serverOutcome(e), pageCount: 6)
        for _ in 0..<50 { await Task.yield() }
        XCTAssertEqual(store[e]?.kind, .words([NormalizedBox(x: 0.1, y: 0.2, w: 0.6, h: 0.03)]))
    }

    /// Demo answers (and past answers) carry no placements: matched on the device, once per passage.
    func testHighlightsAreResolvedOnceAndFocusedWhenTheyLand() async {
        providers = ScriptedProviders(route: .demo)
        viewer = makeViewer(providers, placer: placer)
        await ask(viewer, batteryQuestion, provider)
        provider.send(contentsOf: ScriptedProvider.events(for: battery, highlights: false))
        await until("done") { viewer.session.phase == .done }
        let all = battery.steps.flatMap(\.evidence) + battery.branches.flatMap(\.steps).flatMap(\.evidence)
        await until("placed") { battery.steps.flatMap(\.evidence).allSatisfy { viewer.highlights[$0] != nil } }
        // Each passage arrives as .evidence, inside .step and again in .completed: placed once.
        for e in battery.steps.flatMap(\.evidence) { XCTAssertEqual(placer.count(e), 1, e.quote ?? "") }
        // Asking for them again (cards, the pager, branches) never places one twice.
        for _ in 0..<3 { all.forEach(viewer.highlights.resolve) }
        viewer.navigator.selectStep(1)
        viewer.navigator.selectStep(0)
        await until("branch placed") { all.allSatisfy { viewer.highlights[$0] != nil } }
        for e in all { XCTAssertEqual(placer.count(e), 1, e.quote ?? "") }
        XCTAssertEqual(viewer.pdfFocus.focus?.highlight.page, battery.steps[0].evidence[0].page)
        XCTAssertNotNil(viewer.currentHighlight)
    }

    /// Regression: an empty glass overlay over the PDF (one passage, spotlit exactly) made UIKit re-lay out
    /// the screen in a loop ("Observation tracking feedback loop detected", ~700 in 15 s on a presented
    /// answer; 0 with the overlay unmounted). The overlay only exists when it has a note or a pager.
    func testHighlightOverlayOnlyWhenItHasSomethingToSay() {
        let m = ViewerModel(rulebook: Fixtures.rulebook(), providers: providers)  // Core's real matcher
        m.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        XCTAssertEqual(m.currentHighlight?.match.result, .matched)
        XCTAssertNil(m.highlightChrome, "one passage, spotlit exactly: no overlay")
        m.navigator.selectStep(2)
        XCTAssertEqual(m.highlightChrome, HighlightChrome(evidenceIndex: 0, evidenceCount: 2, note: nil, noteKind: .info))
        m.nextEvidence()
        XCTAssertEqual(m.highlightChrome?.evidenceIndex, 1)
        m.dismissSheet()
        XCTAssertNil(m.highlightChrome, "nothing over the PDF once the answer is closed")

        var missing = battery
        missing.steps = [Step(title: "Missing", text: "Not in the book.",
                              evidence: [Evidence(page: 3, quote: "players may trade energy freely during the auction phase of the game")])]
        m.present(LiveAnswer(question: "q", answer: missing), phase: .done)
        XCTAssertEqual(m.highlightChrome?.note, HighlightPlacer.notFoundNote, "a miss always says so")
        XCTAssertEqual(m.highlightChrome?.noteKind, .miss)
        XCTAssertEqual(m.highlightChrome?.evidenceCount, 1)
    }

    func testAnswerDetailsReportEveryPassage() {
        let m = presented()
        let d = m.answerDetails
        XCTAssertEqual(d?.evidence.map(\.id), ["1.1", "2.1", "3.1", "3.2", "If Without a Battery 1.1"])
        XCTAssertEqual(d?.evidence.first?.step, "Step 1 · General rule")
        XCTAssertEqual(d?.route, .demo)
        XCTAssertEqual(m.routeLabel, "Demo answers")
        XCTAssertTrue(d?.json.contains("\"route\" : \"demo\"") ?? false)
    }

    // MARK: Sheet rule

    func testSheetNeverHidesWhileStreaming() async {
        await ask(viewer, batteryQuestion, provider)
        XCTAssertTrue(viewer.sheetVisible, "from the question on")
        var seen: [Bool] = []
        for e in ScriptedProvider.events(for: battery) {
            provider.send(e)
            await until { viewer.session.phase != .waiting }
            for _ in 0..<5 { await Task.yield() }
            seen.append(viewer.sheetVisible)
        }
        XCTAssertEqual(viewer.session.phase, .done)
        XCTAssertTrue(seen.allSatisfy { $0 }, "\(seen)")
    }

    func testClosingAndReopeningTheSheet() async {
        await ask(viewer, batteryQuestion, provider)
        viewer.dismissSheet()
        XCTAssertFalse(viewer.sheetVisible)
        XCTAssertTrue(viewer.session.isBusy, "the answer still comes")

        let m = presented()
        XCTAssertTrue(m.sheetVisible)
        m.dismissSheet()
        XCTAssertFalse(m.sheetVisible)
        XCTAssertNil(m.pdfFocus.focus, "the PDF goes back to the whole page")
        m.showSheet()
        XCTAssertTrue(m.sheetVisible)
    }

    /// Asked again in Rules: the same panel stays, at the height it's at, and the page waits for the new answer.
    func testAskingAgainKeepsThePanelAndThePage() async {
        let m = presented()
        m.enter(.rules)
        XCTAssertNotNil(m.pdfFocus.focus)
        m.detent = .expanded
        await ask(m, "again", provider)
        XCTAssertTrue(m.sheetVisible)
        XCTAssertEqual(m.detent, .expanded)
        XCTAssertNil(m.highlightChrome, "the last answer's highlight is gone")
        XCTAssertEqual(m.header?.state, .arriving)
        XCTAssertEqual(m.header?.question, "again")
        provider.send(contentsOf: ScriptedProvider.events(for: battery))
        await until("done") { m.session.phase == .done }
        XCTAssertEqual(m.pdfFocus.focus?.highlight.page, battery.steps[0].evidence[0].page)
    }

    /// Asked in Talk, read in Rules: the whole answer on its page, even if it was closed there before.
    func testRulesShowsTheAnswerHeardInTalk() {
        let m = presented()
        m.enter(.rules)
        m.dismissSheet()
        m.enter(.talk)
        XCTAssertTrue(m.presentation.sheetLeaving)
        m.enter(.rules)
        XCTAssertTrue(m.sheetVisible)
        XCTAssertFalse(m.presentation.sheetLeaving)
        XCTAssertEqual(m.pdfFocus.focus?.highlight.page, battery.steps[0].evidence[0].page)
    }

    /// Typed while the last answer is still being written: the panel is already about the next one.
    func testThePanelIsAboutTheQuestionThatWaits() async {
        viewer.enter(.rules)
        await ask(viewer, batteryQuestion, provider)
        provider.send(.firstToken, .verdict(battery.verdict), .spokenAnswer("Keep two."))
        await until { viewer.session.answer?.spokenAnswer != nil }
        viewer.asking.ask("and with two?")
        XCTAssertEqual(viewer.header?.question, "and with two?")
        XCTAssertEqual(viewer.header?.state, .arriving)
        XCTAssertEqual(viewer.cards.map(\.id), [.loading])
        viewer.asking.stop()
        XCTAssertEqual(viewer.session.draft, "and with two?", "its words to rephrase")
        XCTAssertEqual(viewer.header?.verdict, battery.verdict)
    }
}
