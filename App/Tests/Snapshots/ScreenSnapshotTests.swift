import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// Reference images of the screens' main states, built from the same fixtures as the `#Preview`s
/// (Power Plant Rush, the demo answer): a hand-picked list, not every preview, so the images stay few
/// and each one is worth reviewing. A failure attaches the reference, the new image and the diff.
/// Recorded on iOS 27.2 (`SnapshotRuntime`); other runtimes skip.
@MainActor
final class ScreenSnapshotTests: XCTestCase {
    private static let phone = CGSize(width: 402, height: 874)

    private func snap(_ name: String, size: CGSize = phone, typeSize: DynamicTypeSize = .large, dark: Bool = false,
                      safeArea: Bool = false, testName: String = #function, line: UInt = #line,
                      @ViewBuilder _ content: () -> some View) async throws {
        let h = HostedView(size: size, typeSize: typeSize, dark: dark, safeArea: safeArea, content)
        defer { h.close() }
        await h.settle()
        try assertScreen(h, named: name, testName: testName, line: line)
    }

    /// Outside the system sheet the scroll view draws its soft top edge over the verdict (in the app it
    /// sits under the grabber); hidden here so the images show the content.
    private func column(_ model: ViewerModel, _ placement: AnswerPlacement) -> some View {
        AnswerContent(model: model, voice: AskController(), placement: placement)
            .scrollEdgeEffectHidden(true, for: .top)
            .themeBackground(\.sheet)
    }

    // MARK: Answer (S4–S9)

    func testAnswerColumn() async throws {
        try await snap("medium") { column(Fixtures.model(), .sheet(.medium)) }
        try await snap("streaming") { column(Fixtures.model(.streaming), .sheet(.medium)) }
        try await snap("expanded") { column(Fixtures.model(), .sheet(.expanded)) }
        try await snap("branch-dark", dark: true) { column(Fixtures.model(.branch), .sheet(.medium)) }
        try await snap("medium-ax5", typeSize: .accessibility5) { column(Fixtures.model(), .sheet(.medium)) }
    }

    func testAnswerHeaderStates() async throws {
        try await snap("states", size: CGSize(width: 402, height: 1500)) {
            VStack(spacing: 28) {
                AnswerHeader(content: Fixtures.headerArriving)
                AnswerHeader(content: Fixtures.headerStated)
                AnswerHeader(content: Fixtures.headerInferred)
                AnswerHeader(content: Fixtures.headerNotCovered)
                AnswerHeader(content: Fixtures.headerBranchActive)
                AnswerHeader(content: Fixtures.headerLongVerdict)
                AnswerHeader(content: Fixtures.headerFailed, onSettings: {})
            }
            .padding(20).frame(maxHeight: .infinity, alignment: .top).themeBackground(\.sheet)
        }
    }

    func testStepCardStates() async throws {
        try await snap("states", size: CGSize(width: 402, height: 1100)) {
            VStack(spacing: 12) {
                ForEach(Array(Fixtures.cardStates.enumerated()), id: \.offset) { _, c in StepCard(content: c) }
            }
            .padding(20).frame(maxHeight: .infinity, alignment: .top).themeBackground(\.sheet)
        }
    }

    // MARK: Ask (S3)

    /// The floating ask field over a dense page: its symbol (#35) and its legibility on Liquid Glass (#48), idle
    /// and dictating (where interactive glass used to light an oval across the field), light and dark.
    func testAskField() async throws {
        for dark in [false, true] {
            for dictating in [false, true] {
                let voice = AskController()
                if dictating { voice.showDictatingForPreview() }
                let name = (dictating ? "dictating" : "floating") + (dark ? "-dark" : "")
                try await snap(name, size: CGSize(width: 402, height: 220), dark: dark) {
                    AskField(text: .constant(""), voice: voice, style: .floating) { _ in }
                        .padding(.horizontal, 16)
                        .frame(maxHeight: .infinity, alignment: .bottom)
                        .padding(.bottom, 24)
                        .background(Fixtures.busyBackdrop)
                }
            }
        }
    }

    // MARK: Viewer (S6–S8)

    func testViewerLandscape() async throws {
        let model = Fixtures.model()
        let h = ViewerLayoutTests.viewer(model, size: CGSize(width: 874, height: 402))
        defer { h.close() }
        _ = await h.settle { h.element("pdfView")?.value.hasPrefix("Zoomed, spotlight") == true }
        await h.settle()
        await h.settleRendering()
        try assertScreen(h, named: "answer-column")
    }

    func testHighlightOverlay() async throws {
        try await snap("states", size: CGSize(width: 402, height: 360)) {
            VStack(spacing: 16) {
                HighlightOverlay(evidenceIndex: 0, evidenceCount: 2, note: nil) {}
                HighlightOverlay(evidenceIndex: 0, evidenceCount: 1, note: "See the diagram, lower half") {}
                HighlightOverlay(evidenceIndex: 0, evidenceCount: 2, note: HighlightPlacer.partialNote, noteKind: .partial) {}
                HighlightOverlay(evidenceIndex: 1, evidenceCount: 2, note: HighlightPlacer.notFoundNote, noteKind: .miss) {}
            }
            .padding(.vertical).frame(maxHeight: .infinity, alignment: .top).background(Fixtures.pageBackdrop)
        }
    }

    // MARK: Game page (S13) and sessions (S12), on the owner's 13 mini

    private static let mini = CGSize(width: 375, height: 812)

    func testGamePage() async throws {
        try await snap("ongoing", size: Self.mini, safeArea: true) { GamePageFixtures.page(GamePageFixtures.ongoing) }
        try await snap("fresh", size: Self.mini, safeArea: true) { GamePageFixtures.page(GamePageFixtures.fresh) }
        try await snap("ongoing-dark", size: Self.mini, dark: true, safeArea: true) { GamePageFixtures.page(GamePageFixtures.ongoing) }
        try await snap("ongoing-ax5", size: Self.mini, typeSize: .accessibility5, safeArea: true) {
            GamePageFixtures.page(GamePageFixtures.ongoing)
        }
    }

    func testSessionQuestions() async throws {
        try await snap("ongoing", size: Self.mini, safeArea: true) {
            SessionQuestionsSheet(content: GamePageFixtures.questions, onSelect: { _ in }, onEnd: {}, onClose: {})
        }
        try await snap("past-dark", size: Self.mini, dark: true, safeArea: true) {
            SessionQuestionsSheet(content: GamePageFixtures.pastQuestions, onSelect: { _ in }, onEnd: {}, onClose: {})
        }
    }

    // MARK: Adding rulebooks (S14)

    func testAddRulebooks() async throws {
        try await snap("suggested", safeArea: true) { AddRulebooksFixtures.sheet(AddRulebooksFixtures.suggested) }
        try await snap("sorting", safeArea: true) { AddRulebooksFixtures.sheet(AddRulebooksFixtures.sorting) }
        try await snap("unsorted-dark", dark: true, safeArea: true) { AddRulebooksFixtures.sheet(AddRulebooksFixtures.unsorted) }
    }

    /// Book names on the proof line, the cards and the pager when two books are joined.
    func testSeveralBooksAnswer() async throws {
        try await snap("medium") { column(Fixtures.setModel(card: 1), .sheet(.medium)) }
        try await snap("pager", size: CGSize(width: 402, height: 200)) {
            VStack(spacing: 16) {
                HighlightOverlay(evidenceIndex: 0, evidenceCount: 2, note: nil, location: "Solar Expansion p.2") {}
                HighlightOverlay(evidenceIndex: 1, evidenceCount: 2, note: HighlightPlacer.partialNote, noteKind: .partial,
                                 location: "Power Plant Rush p.3") {}
            }
            .padding(.vertical).frame(maxHeight: .infinity, alignment: .top).background(Fixtures.pageBackdrop)
        }
    }

    // MARK: My Games, Settings, Answer Details

    func testLibrary() async throws {
        try await snap("games", safeArea: true) { LibraryScreen(library: LibraryFixtures.model(), voice: AskController()) }
        try await snap("selecting", safeArea: true) { LibraryFixtures.selecting(selected: ["tile-garden.pdf", "woodland-court.pdf"]) }
        // #27: at the largest text size the rows stack (cover above the text) instead of breaking words.
        try await snap("selecting-ax5", size: CGSize(width: 375, height: 812), typeSize: .accessibility5, safeArea: true) {
            LibraryFixtures.selecting(selected: ["tile-garden.pdf"])
        }
        // S1: the ongoing sessions on top (13 mini, light and dark).
        for dark in [false, true] {
            try await snap(dark ? "playing-dark" : "playing", size: Self.mini, dark: dark, safeArea: true) {
                NavigationStack {
                    GameList(games: LibraryFixtures.games, playing: LibraryFixtures.playing, covers: LibraryFixtures.covers,
                             selection: .constant([]), loadCover: { _, _, _ in }, onDelete: { _ in })
                        .navigationTitle("My Games")
                        .themeBackground(\.groupedBackground)
                }
            }
        }
        try await snap("empty", safeArea: true) { LibraryScreen(library: LibraryFixtures.model(games: []), voice: AskController()) }
        try await snap("empty-dark", dark: true, safeArea: true) {
            LibraryScreen(library: LibraryFixtures.model(games: []), voice: AskController())
        }
    }

    func testSettings() async throws {
        try await snap("bundled-token", safeArea: true) {
            SettingsView(status: Fixtures.routeBundled, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        }
        try await snap("nothing-set-up", safeArea: true) {
            SettingsView(status: Fixtures.routeNone, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        }
    }

    func testAnswerDetails() async throws {
        try await snap("reports", safeArea: true) {
            AnswerDetailsView(reports: Fixtures.evidenceReports, route: "ackshually server · ackshually.badyass.xyz", onCopy: {}, onDone: {})
        }
    }
}
