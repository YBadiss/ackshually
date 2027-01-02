import Foundation
import Observation
import AckshuallyCore

/// One open game: its questions and its rulebook (created by `LibraryModel`, kept when you go back). A thin coordinator
/// over its parts, which views use directly:
/// - `asking` (`AskModel`): asking, out loud or typed, and what the meeple says;
/// - `session` (`AnswerSession`): asking, streaming, stop/retry, follow-ups, failures, feedback;
/// - `navigator` (`CardNavigator`): cards, branches, the quote pager, "More";
/// - `highlights` (`HighlightStore`): quote → highlight, resolved once off the main thread;
/// - `pdfFocus` (`PDFFocusModel`): what the PDF zooms to and whether the reader moved it;
/// - `presentation` (`ViewerPresentation`): Settings / Answer Details.
/// It wires their changes together (a new card moves the PDF, a resolved highlight focuses it, a missing
/// credential opens Settings) and owns the one rule for when the answer is on screen (`sheetVisible`).
@MainActor
@Observable
final class ViewerModel {
    /// The game or file it is for (nil in previews and tests).
    let place: GameRoute?
    /// Talk or Rules: which of its two screens is up.
    private(set) var mode = GameMode.talk
    let session: AnswerSession
    let asking: AskModel
    let navigator: CardNavigator
    let highlights: HighlightStore
    let pdfFocus = PDFFocusModel()
    let presentation = ViewerPresentation()
    /// The books on the server: read before the first question (#56).
    let preparation: BookPreparationModel
    let providers: any AnswerProviderFactory

    /// The document on screen and asked about: the game's books in play (S13), joined.
    var rulebook: LoadedRulebook { session.rulebook }

    var detent: SheetDetent = .medium
    /// The reader closed the answer (header ✕, Hide Answer). The only stored input of `sheetVisible`.
    private(set) var sheetClosed = false

    /// The set of books last handed to `session.stage` (`Library.signature`), so it is staged once.
    @ObservationIgnored var stagedSignature: String?
    /// Unit tests' placer, kept when the books in play change.
    @ObservationIgnored private let placeOverride: HighlightStore.Placer?

    init(rulebook: LoadedRulebook, providers: any AnswerProviderFactory, place: GameRoute? = nil,
         ear: any SpeechListening = SpeechInput(), voice: any SpeechOutput = SystemVoice(),
         placer: HighlightStore.Placer? = nil, preparation: (any BookPreparation)? = nil) {
        self.place = place
        self.preparation = BookPreparationModel(preparation: preparation ?? ScriptedPreparation())
        let books = self.preparation
        self.providers = providers
        placeOverride = placer
        session = AnswerSession(rulebook: rulebook, providers: providers)
        navigator = CardNavigator(session: session)
        highlights = placer.map(HighlightStore.init(place:)) ?? HighlightStore(matcher: rulebook.matcher)
        asking = AskModel(session: session, preparation: books, ear: ear, voice: voice)
        session.onChange = { [unowned self] in
            self.sessionChanged($0)
            self.asking.answerChanged()
        }
        navigator.onCardChange = { [unowned self] in
            self.pdfFocus.followEvidence()
            self.refocus()
        }
        highlights.onResolved = { [unowned self] e, h in
            self.logMatch(e, h)
            if let cur = self.navigator.currentEvidence, HighlightStore.key(cur) == HighlightStore.key(e) { self.refocus() }
        }
    }

    // MARK: Talk and Rules

    /// The same conversation on the other screen. Rules shows the whole answer, on the page it's written.
    func enter(_ mode: GameMode) {
        self.mode = mode
        asking.isSilent = mode == .rules
        presentation.sheetLeaving = mode == .talk
        if mode == .rules, !sheetVisible { showSheet() }
    }

    // MARK: Sheet

    /// When the answer (sheet or column) is over the rulebook: from the question on, until the reader closes it. A book that
    /// couldn't be read says so there too.
    var sheetVisible: Bool { (session.answer != nil || bookFailed) && !sheetClosed }

    private var bookFailed: Bool { if case .failed = preparation.reading { true } else { false } }

    /// An answer is on its way.
    var isBusy: Bool { session.isBusy || asking.isAskingNext }

    /// The sheet's header. Asked again, the sheet stays and only its words change: the question and what covers the wait.
    var header: HeaderContent? {
        if case .failed(let title) = preparation.reading {
            return HeaderContent(state: .failed(AnswerFailure(message: BookReading.failed(title: title).words(line: 0))), question: "")
        }
        if asking.isAskingNext {
            let next = asking.content
            return HeaderContent(state: .arriving, question: next.question, photos: next.photos, waitingLine: asking.waitingLine, isBusy: true)
        }
        var header = navigator.header
        if header?.state == .arriving { header?.waitingLine = asking.waitingLine }
        return header
    }

    var cards: [CardItem] { asking.isAskingNext ? [CardItem(id: .loading, content: .loading(number: 1))] : navigator.cardItems }

    func dismissSheet() {
        sheetClosed = true
        pdfFocus.clear()
    }

    func showSheet() {
        guard session.answer != nil || bookFailed else { return }
        sheetClosed = false
        detent = .medium
        pdfFocus.followEvidence()
        refocus()
    }

    /// "More" on a truncated card: the expanded answer, scrolled to that step's full text.
    func showMore(_ card: CardID) {
        navigator.showMore(card)
        detent = .expanded
    }

    private func sessionChanged(_ change: AnswerSession.Change) {
        switch change {
        case .started:
            // The page stays where it is, without the last answer's highlight.
            navigator.reset()
            pdfFocus.clear()
            if sheetClosed || detent == .collapsed { detent = .medium }
            sheetClosed = false
        case .cleared:
            navigator.reset()
            pdfFocus.clear()
        case .needsCredential:
            presentation.settings = true
        case .rulebookChanged:
            // A new document: placements and the PDF position were for the old one's pages.
            highlights.reset(place: placeOverride ?? HighlightStore.placer(rulebook.matcher))
            pdfFocus.clear()
        case .evidence(let evidence):
            // The server's engine places every quote it streams (`.highlight` follows): no local matching then.
            if !serverPlaces { evidence.forEach(highlights.resolve) }
        case .highlight(let e, let outcome):
            highlights.record(e, outcome: outcome, pageCount: rulebook.pdf.pageCount)
        case .step(let i):
            navigator.rebuild(newStep: i)
        case .updated:
            navigator.rebuild()
        case .completed:
            navigator.rebuild()
            logAnswer()
        case .stopped:
            if session.answer != nil { navigator.rebuild() }
        case .failed:
            break
        }
    }

    // MARK: PDF

    var currentHighlight: Highlight? { navigator.currentEvidence.flatMap { highlights[$0] } }

    /// The overlay over the PDF: a note when the spotlight isn't the exact quote, a pager when the step
    /// cites several passages; nil when there is nothing to say (one passage, spotlit exactly). Never an
    /// empty overlay: an empty glass container over the PDF made UIKit re-lay out the screen in a loop
    /// ("Observation tracking feedback loop detected", ~45 per second).
    var highlightChrome: HighlightChrome? {
        guard sheetVisible, pdfFocus.focus != nil else { return nil }
        let h = currentHighlight
        let note = h?.note ?? (h?.kind == .wholePage ? HighlightPlacer.notFoundNote : nil)
        let count = navigator.currentStep?.evidence.count ?? 0
        guard note != nil || count > 1 else { return nil }
        // Several books: the pager says which book the passage is in ("Riverfolk p.4").
        let contents = rulebook.contents
        let location = contents.isJoined ? navigator.currentEvidence.map { contents.reference(for: $0.page).label } : nil
        return HighlightChrome(evidenceIndex: navigator.evidenceIndex, evidenceCount: count, note: note,
                               noteKind: h.map { HighlightNoteKind($0.match) } ?? .info, location: location)
    }

    func nextEvidence() {
        guard navigator.nextEvidence() else { return }
        pdfFocus.followEvidence()
        refocus()
    }

    /// The book switcher (several books in play): the PDF jumps to that book's first page and stays there
    /// (like a pan) until a new card, a double-tap or the next quote.
    func showBook(_ index: Int) {
        guard let part = rulebook.contents.parts[safe: index] else { return }
        pdfFocus.showPage(part.firstPage)
    }

    /// S8 double-tap: back to the evidence after a pinch/pan, otherwise evidence zoom ↔ full page.
    func toggleZoom() {
        guard currentHighlight != nil else { return }
        pdfFocus.toggleZoom()
        refocus()
    }

    /// Re-center after the visible area changes (sheet detent), unless the user is inspecting.
    func visibleAreaChanged() {
        guard pdfFocus.followsEvidence else { return }
        refocus()
    }

    private func refocus() {
        guard let e = navigator.currentEvidence else { return }  // branch cards keep the PDF where it is
        if let h = highlights[e] { pdfFocus.show(h) } else if !serverPlaces { highlights.resolve(e) }
    }

    /// The answer on screen comes from the server, which sends each evidence item's placement. Past answers
    /// (a saved one: no route) and the demo are matched on the device.
    private var serverPlaces: Bool { session.route == .server }

    // MARK: Answer Details

    var answerDetails: AnswerDetailsExport? {
        session.answer.map { AnswerDetailsExport(answer: $0, turns: session.turns, route: session.route, highlights: highlights,
                                         contents: rulebook.contents) }
    }

    var routeLabel: String? { session.route?.label(serverHost: providers.serverHost) }

    /// Debug builds: the raw answer when it completes and each quote's match as it resolves.
    private func logAnswer() {
        #if DEBUG
        guard let d = answerDetails else { return }
        AnswerSession.log.debug("answer: \(d.json, privacy: .public)")
        #endif
    }

    private func logMatch(_ e: Evidence, _ h: Highlight) {
        #if DEBUG
        AnswerSession.log.debug("evidence p.\(e.page) \(h.match.result.rawValue, privacy: .public) [\(h.match.detail, privacy: .public)] rects=\(h.match.rects) quote=\(e.quote ?? "–", privacy: .public)")
        #endif
    }

    // MARK: Saved answers

    /// A saved answer on screen again. `document`: the books it was asked about, when they
    /// aren't the ones open.
    func show(_ turn: SessionTurn, of conversation: GameSession, with document: LoadedRulebook? = nil) {
        // The next question follows this answer, not those after it.
        var conversation = conversation
        if let i = conversation.turns.firstIndex(where: { $0.id == turn.id }) { conversation.turns = Array(conversation.turns[...i]) }
        session.resume(conversation, with: document)
        present(LiveAnswer(turn), phase: .done, route: nil)
    }

    // MARK: Previews / screenshots

    /// Shows an answer without streaming (previews, `-present`, a recorded answer). Highlights are placed synchronously.
    func present(_ live: LiveAnswer, phase: AnswerPhase, route: AnswerRoute.Kind? = .demo) {
        session.present(live, phase: phase, route: route)
        asking.shown()
        pdfFocus.clear()
        sheetClosed = false
        detent = .medium
        for e in (live.steps + live.branches.flatMap(\.steps)).flatMap(\.evidence) {
            if let h = highlights.placeNow(e) { logMatch(e, h) }
        }
        logAnswer()
        navigator.cardID = nil
        navigator.rebuild()
    }
}
