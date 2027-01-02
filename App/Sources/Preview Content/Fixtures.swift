import SwiftUI
import PDFKit
import AckshuallyCore

/// Shared preview fixtures, built on Core's fake rulebook ("Power Plant Rush") so every screen
/// can be iterated on without an API key. Quotes are verbatim from the fixture pages.
@MainActor
enum Fixtures {
    static let answer = DemoProvider.batteryAnswer
    static let branches = answer.branches + [Branch(condition: "Two Batteries", verdict: "Keep all 3.")]

    static let rulebookURL: URL = {
        let u = FileManager.default.temporaryDirectory.appending(path: "power-plant-rush.pdf")
        if !FileManager.default.fileExists(atPath: u.path) { _ = try? FixtureRulebook.write(to: u) }
        return u
    }()

    static let pdf: PDFDocument = PDFDocument(url: rulebookURL) ?? PDFDocument()

    static func focus(_ zoom: ZoomMode) -> PDFFocus {
        let matcher = QuoteMatcher(document: PDFDocument(url: rulebookURL) ?? PDFDocument())
        let h = HighlightPlacer.place(answer.steps[1].evidence[0], matcher: matcher)
        return PDFFocus(token: 1, highlight: h, zoom: zoom)
    }

    /// The generated sample's text (its densest page, repeated) set like a dense rulebook page: black text on white,
    /// filling the area behind the controls. The worst case for floating glass (#48). Generated content only.
    static var busyBackdrop: some View {
        let pages = (0..<pdf.pageCount).compactMap { pdf.page(at: $0)?.string }
        let text = pages.max { $0.count < $1.count } ?? ""
        return Text(String(repeating: text.replacingOccurrences(of: "\n", with: " ") + " ", count: 12))
            .font(.system(size: 13))
            .foregroundStyle(.black)
            .padding(.horizontal, 24)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            .clipped()
            .background(.white)
            .ignoresSafeArea()
    }

    /// Something page-like behind floating glass controls in previews.
    static var pageBackdrop: some View {
        LinearGradient(colors: [Color(white: 0.98), Color(red: 0.95, green: 0.9, blue: 0.8)], startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
    }

    /// A made-up table: a board and a few pieces.
    static let photo = table([.systemRed, .systemBlue, .systemYellow])
    static let photos = [photo, table([.systemGreen, .systemOrange])]

    private static func table(_ pieces: [UIColor]) -> QuestionPhoto {
        let jpeg = UIGraphicsImageRenderer(size: CGSize(width: 400, height: 300)).jpegData(withCompressionQuality: 0.8) { c in
            func fill(_ color: UIColor, _ path: UIBezierPath) { color.setFill(); path.fill() }
            fill(UIColor(red: 0.42, green: 0.29, blue: 0.2, alpha: 1), UIBezierPath(rect: c.format.bounds))
            fill(UIColor(red: 0.8, green: 0.88, blue: 0.72, alpha: 1), UIBezierPath(roundedRect: CGRect(x: 50, y: 35, width: 300, height: 230), cornerRadius: 10))
            for (i, color) in pieces.enumerated() {
                fill(color, UIBezierPath(ovalIn: CGRect(x: 90 + i * 85, y: 90 + i * 30, width: 50, height: 50)))
            }
        }
        return QuestionPhoto(jpeg: jpeg)
    }

    // MARK: Header states

    static let headerPhoto = HeaderContent(state: .answered, question: "Can red build here?", photos: photos, verdict: "No, blue already has a plant there.",
                                           confidence: .stated, pages: [.page(3)])

    static let headerArriving = HeaderContent(state: .arriving, question: answer.restatedQuestion, isBusy: true)
    static let headerStreaming = HeaderContent(state: .answered, question: answer.restatedQuestion, verdict: answer.verdict,
                                               confidence: .stated, pages: [.page(3)], isBusy: true)
    static let headerStated = HeaderContent(state: .answered, question: answer.restatedQuestion, verdict: answer.verdict,
                                            confidence: .stated, pages: [.page(3), .page(4)])
    static let headerInferred = HeaderContent(state: .answered, question: "Can I trade energy for coins with another player?",
                                              verdict: "No: energy can't be traded at all, so not for coins either.",
                                              confidence: .inferred, pages: [.page(3)])
    static let headerNotCovered = HeaderContent(state: .answered, question: "Can a Windmill be sold back?",
                                                verdict: "Probably not; the rules don't mention selling plants.",
                                                confidence: .notCovered, pages: [])
    static let headerNeedsMore = HeaderContent(state: .answered, question: "How many points do you have?",
                                               verdict: "Show me your board: add a photo, or tell me what's on it.",
                                               confidence: .needsMore, pages: [])
    static let headerBranchActive = HeaderContent(state: .answered, question: answer.restatedQuestion, verdict: "Discard all 3.",
                                                  confidence: .stated, pages: [.page(3)], condition: "Without a Battery")
    /// Longer than the 3-line cap (old prompts produced verdicts like this).
    static let headerLongVerdict = HeaderContent(state: .answered, question: "If I can't place any color, what do I do?",
                                                 verdict: "You still must pick tiles, and any you can't or don't want to place go to your floor line, costing you minus points. Taking is not optional, and the starting player marker counts as a floor tile too.",
                                                 confidence: .inferred, pages: [.page(3), .page(4), .page(5)])
    // MARK: Settings

    /// A TestFlight build: "Version 0.3.0 (42) · abc1234 · 28 Nov" (en_GB).
    static let buildInfo = BuildInfo(version: "0.3.0", build: "42", commit: "abc1234",
                                     date: Date(timeIntervalSince1970: 1_795_824_000)) // 2026-11-28 00:00 UTC
    static let routeDevToken = RouteStatus(active: .devToken, serverHost: "ackshually.app")
    static let routeAccount = RouteStatus(active: .account, serverHost: "ackshually.app")
    static let account = Account(id: "6f1d2c3b-0000-4000-8000-000000000001", email: "sam@example.com")
    static let invites = InvitesContent(invites: InviteLinks(links: [inviteLink("b"), inviteLink("a", email: "ann@example.com")], left: 3))
    nonisolated static func inviteLink(_ id: String, email: String? = nil) -> InviteLinks.Link {
        let made = Date(timeIntervalSince1970: 1_798_459_200) // 2026-12-28 12:00 UTC
        return .init(id: id, url: URL(string: "https://ackshually.app/join/\(id)")!, created: made, expires: made.addingTimeInterval(30 * 86_400),
                     joined: email != nil, email: email)
    }
    static let routeOverride = RouteStatus(active: .tokenOverride, serverHost: "ackshually.app", tokenOverrideSaved: true)
    static let routeNone = RouteStatus(active: .none, serverHost: "ackshually.app")

    static let tokenRejected = "The server didn't accept your access token. It may be mistyped or revoked: check it in Settings."
    static let dailyLimit = "Out of questions for today. Back tomorrow!"
    static let headerFailed = HeaderContent(state: .failed(AnswerFailure(message: tokenRejected, opensSettings: true)),
                                            question: "Can I keep energy?")

    // MARK: Cards

    static let cardStates: [StepCardContent] = [
        .step(number: 1, title: "General rule", pages: [.page(3)], text: answer.steps[0].text, figure: false),
        .step(number: 2, title: "Scoring track", pages: [.page(4)], text: "The scoring track shows 1 point per 3 energy spent.", figure: true),
        .loading(number: 3),
        .step(number: 3, title: "Long step", pages: [.page(4)], text: longStepText, figure: false),
        .branch(condition: "No Battery", verdict: "Discard all 3."),
        .web(number: 2, WebFinding(site: "bgg.com", date: "2021", role: "Designer",
                                   quote: "Yes, as long as he has boots.", warning: "Designer disagrees")),
    ]

    static let cardItems: [CardItem] = answer.steps.enumerated().map { i, s in
        CardItem(id: .step(i), content: .step(s, number: i + 1))
    } + [CardItem(id: .step(answer.steps.count), content: cardStates[3])]

    /// More than a card's line limit at any size: the card truncates and shows "More".
    static let longStepText = "A player who owns a Battery keeps up to 2 unused energy at the end of the turn instead of discarding them. "
        + "Any additional energy is discarded as normal, and energy kept this way can be spent on the next turn like any other energy. "
        + "The Battery does not produce energy itself, and keeping energy is optional: you may still discard it."

    static let evidenceReports: [EvidenceReport] = [
        EvidenceReport(id: "1.1", step: "Step 1 · General rule", page: 3, quote: "you must discard all unused energy",
                       match: MatchInfo(result: .matched, detail: "matched", matchedPage: 3, errorRate: 0, geometryScore: 0.91, rects: 1)),
        EvidenceReport(id: "2.1", step: "Step 2 · Battery exception", page: 4, quote: "keeps up to 2 unused energy",
                       match: MatchInfo(result: .matchedOtherPage, detail: "matched on p.4 (claimed p.3)", matchedPage: 4, rects: 1)),
        EvidenceReport(id: "2.3", step: "Step 2 · Battery exception", page: 15, quote: "Spend two supporters matching a sympathetic clearing. Remove all enemy pieces there and place the matching base.",
                       match: MatchInfo(result: .matched, detail: "matched (2 fragments, 100% of the quote)", matchedPage: 15, errorRate: 0,
                                        geometryScore: 0.85, rects: 2, layout: .fragments, coverage: 1, fragments: 2)),
        EvidenceReport(id: "2.4", step: "Step 2 · Battery exception", page: 3, quote: "At the end of your turn you must discard all unused energy, and players may then trade it freely.",
                       match: MatchInfo(result: .partial, detail: "partial match (52% of the quote)", matchedPage: 3, errorRate: 0.48,
                                        geometryScore: 0.95, rects: 2, layout: .partial, coverage: 0.52, fragments: 1)),
        EvidenceReport(id: "2.2", step: "Step 2 · Battery exception", page: 4, quote: "They do rule this clearing, so they can move here.",
                       match: MatchInfo(result: .notMatched, detail: "not matched (best error 44%)", errorRate: 0.44)),
        EvidenceReport(id: "3.1", step: "Step 3 · Scoring track", page: 4, quote: nil,
                       box: NormalizedBox(x: 0.15, y: 0.55, w: 0.7, h: 0.3), match: MatchInfo(result: .figureBox, detail: "figure box", rects: 1)),
        EvidenceReport(id: "3.2", step: "Step 3 · Scoring track", page: 2, quote: "Players take turns in clockwise order", match: nil),
    ]

    static let stepRows: [StepRow] = answer.steps.enumerated().map {
        StepRow(index: $0, title: $1.displayTitle(number: $0 + 1), text: $1.text, pages: $1.citedPages.map(PageReference.page))
    }

    static func branchRows(active: Int?) -> [BranchRow] {
        branches.enumerated().map { BranchRow(index: $0, condition: $1.condition, verdict: $1.verdict, isActive: active == $0) }
    }

    // MARK: Model

    enum ModelState { case idle, streaming, answered, branch }

    /// The sample rulebook, loaded (a fresh one per call: each session owns its documents).
    static func rulebook() -> LoadedRulebook {
        guard let rb = LoadedRulebook(url: rulebookURL) else { preconditionFailure("fixture rulebook at \(rulebookURL.path)") }
        return rb
    }

    static func model(_ state: ModelState = .answered, detent: SheetDetent = .medium, mode: GameMode = .rules,
                      dependencies: AppDependencies = .preview) -> ViewerModel {
        let m = ViewerModel(rulebook: rulebook(), providers: dependencies.providers)
        m.enter(mode)
        var live = LiveAnswer(question: "what happens to my energy at end of turn if I have the battery", answer: answer)
        switch state {
        case .idle:
            return m
        case .streaming:
            live.complete = false
            live.steps = Array(live.steps.prefix(1))
            m.present(live, phase: .streaming)
        case .answered:
            m.present(live, phase: .done)
        case .branch:
            m.present(live, phase: .done)
            m.navigator.selectBranch(0)
        }
        m.detent = detent
        return m
    }

    /// Rules, with a long new book being read.
    static func readingModel(_ state: ModelState = .idle, seconds: Int = 110) -> ViewerModel {
        let m = model(state)
        m.preparation.show(.underway(pages: 283, seconds: seconds))
        return m
    }
}
