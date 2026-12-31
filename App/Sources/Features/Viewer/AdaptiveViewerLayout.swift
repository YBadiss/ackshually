import SwiftUI
import PDFKit

/// The one place that decides the viewer's layout:
/// - compact / portrait: PDF full-bleed, the answer in a system sheet with detents (S4–S9)
/// - wide (iPad, Mac, phone landscape): the answer in a trailing column beside the PDF. Our own
///   column, not `.inspector`: on iPhone `.inspector` falls back to a second sheet next to the
///   answer sheet, and the two kept a cold launch's first layout from ever finishing (100% CPU)
/// Also owns the floating chrome over the PDF (the ask field) and tells the PDF
/// how much of it the sheet / field covers: the sheet's target detent height, so the PDF moves
/// together with the sheet instead of waiting for it to settle.
struct AdaptiveViewerLayout: View {
    var model: ViewerModel
    var voice: AskController
    var document: PDFDocument
    /// The whole window (measured outside the answer column, so opening it can't flip the layout).
    var windowSize: CGSize
    /// A past session (S12): Resume Session stands where the ask field is.
    var onResume: (() -> Void)? = nil
    @Environment(\.theme) private var theme
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.displayScale) private var displayScale
    @State private var container = Container()
    /// The window's bottom safe area without the keyboard (`container.safeBottom` includes it).
    @State private var homeIndicatorInset: CGFloat = 0
    /// Height of the answer sheet's selected detent (nil while it isn't presented or not yet measured).
    @State private var sheetCovered: CGFloat?
    @State private var askHeight: CGFloat = 0
    /// Height of the quote pager + highlight note over the PDF (keeps evidence below them).
    @State private var overlayHeight: CGFloat = 0
    @State private var covered: CGFloat = 0

    struct Container: Equatable {
        var size: CGSize = .zero
        var safeBottom: CGFloat = 0
    }

    private struct VisibleArea: Equatable {
        var covered: CGFloat
        var size: CGSize
    }

    private var wide: Bool {
        let s = windowSize
        return s.width >= theme.layout.sideBySideMinWidth && (s.width > s.height || sizeClass == .regular)
    }

    /// Nothing is presented until the first layout pass says which layout this is.
    private var measured: Bool { windowSize != .zero && container.size != .zero }
    private var sheetPresented: Bool { measured && model.sheetVisible && !wide }
    private var showsAskField: Bool { !model.sheetVisible }

    /// What covers the bottom of the PDF: the sheet's selected detent (not its live edge, so a
    /// drag doesn't re-center until it lands on a detent), or the ask field.
    private var liveCovered: CGFloat {
        // Until the sheet has measured its detents, keep what was covered before.
        if sheetPresented { return sheetCovered ?? covered }
        if showsAskField { return askHeight + container.safeBottom }
        return 0
    }

    var body: some View {
        HStack(spacing: 0) {
            ZStack(alignment: .bottom) {
                pdf
                    .ignoresSafeArea(.container, edges: .bottom)
                    .ignoresSafeArea(.keyboard)
                floatingControls
            }
            .onGeometryChange(for: Container.self) {
                Container(size: $0.size, safeBottom: $0.safeAreaInsets.bottom)
            } action: { container = $0 }
            .background {
                Color.clear
                    .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.bottom } action: { homeIndicatorInset = $0 }
                    .ignoresSafeArea(.keyboard)
            }
            if columnPresented {
                Rectangle().fill(theme.colors.chromeSeparator).frame(width: 1 / displayScale).ignoresSafeArea()
                AnswerInspector(model: model, voice: voice)
                    .frame(width: inspectorIdealWidth)
                    .transition(.move(edge: .trailing))
            }
        }
        // Hairline under the (darker) navigation bar: bar, PDF and answer column read as three surfaces.
        .overlay(alignment: .top) {
            Rectangle().fill(theme.colors.chromeSeparator).frame(height: 1 / displayScale)
                .accessibilityHidden(true)
        }
        .animation(theme.sheetAnimation, value: columnPresented)
        // Re-center when what covers the PDF changes (detent, ask field, rotation). No delayed
        // retry: the target detent height is known up front, so the PDF animates with the sheet.
        .onChange(of: VisibleArea(covered: liveCovered, size: container.size)) { _, area in
            covered = area.covered
            model.visibleAreaChanged()
        }
        .onChange(of: sheetPresented, initial: true) { _, p in
            model.presentation.answerSheetPresented = p
            if !p { sheetCovered = nil }
        }
        .sheet(isPresented: sheetBinding) {
            AnswerSheet(model: model, voice: voice,
                        containerHeight: container.size.height + container.safeBottom,
                        bottomInset: homeIndicatorInset) { sheetCovered = $0 }
                .themed()
        }
        .toolbar {
            let shown = wide && model.session.answer != nil
            if #available(iOS 26.4, *) {
                answerToggle.hidden(!shown)
            } else if shown {
                answerToggle
            }
        }
    }

    private var answerToggle: some ToolbarContent {
        ToolbarItem(placement: .primaryAction) {
            Button(model.sheetVisible ? "Hide Answer" : "Show Answer", systemImage: "sidebar.trailing", action: toggleAnswer)
                .accessibilityIdentifier("toggleAnswer")
        }
    }

    private func toggleAnswer() {
        withAnimation(theme.sheetAnimation) { model.sheetVisible ? model.dismissSheet() : model.showSheet() }
    }

    private var inspectorIdealWidth: CGFloat {
        let r = theme.layout.inspectorWidthRange
        return min(max(windowSize.width * theme.layout.inspectorFraction, r.lowerBound), r.upperBound)
    }

    // Read-only: neither can be dismissed by a gesture (the header's Close button closes the
    // answer), so SwiftUI only writes `false` when a rotation moves the answer from one to the other.
    private var sheetBinding: Binding<Bool> {
        Binding { sheetPresented } set: { _ in }
    }

    /// Wide layouts show the answer as a trailing column beside the PDF.
    private var columnPresented: Bool { measured && model.sheetVisible && wide }

    // MARK: PDF

    private var pdf: some View {
        PDFViewer(document: document, focus: model.pdfFocus.focus, bottomObscured: covered, topObscured: overlayHeight,
                  onUserMove: { model.pdfFocus.userMovedPDF = true },
                  onDoubleTap: { model.toggleZoom() })
            .overlay(alignment: .top) {
                if let chrome = model.highlightChrome {
                    HighlightOverlay(evidenceIndex: chrome.evidenceIndex, evidenceCount: chrome.evidenceCount,
                                     note: chrome.note, noteKind: chrome.noteKind, location: chrome.location,
                                     onNext: { model.nextEvidence() })
                        .padding(.top, theme.spacing.s)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { overlayHeight = $0 }
                        .onDisappear { overlayHeight = 0 }
                }
            }
    }

    // MARK: Floating chrome

    private var floatingControls: some View {
        VStack(spacing: theme.spacing.m) {
            // S2: while the server reads scanned pages, just above the ask field (or the sheet).
            if let p = model.preparation.progress {
                ScanProgressLine(done: p.done, total: p.total, waiting: p.waiting)
                    .frame(maxWidth: theme.layout.askFieldMaxWidth)
                    .padding(.horizontal, theme.spacing.xl)
                    .transition(.opacity)
            }
            if showsAskField {
                askArea
                    .frame(maxWidth: theme.layout.askFieldMaxWidth)
                    .padding(.horizontal, theme.spacing.xl)
                    .padding(.bottom, theme.spacing.s)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { askHeight = $0 + theme.spacing.s }
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        // Above the sheet's top edge (the sheet is a separate presentation, not in this stack).
        .padding(.bottom, sheetPresented ? max(covered - container.safeBottom, 0) + theme.spacing.m : 0)
        .animation(theme.sheetAnimation, value: showsAskField)
        .animation(.smooth, value: model.preparation.progress == nil)
    }

    @ViewBuilder private var askArea: some View {
        if model.session.isReadOnly, let onResume {
            ResumeSessionButton(action: onResume)
        } else if model.session.phase == .waiting, let q = model.session.answer?.question {
            WaitingBar(question: q) { model.session.stop() }
        } else {
            AskField(text: Bindable(model.session).draft, photos: Bindable(model.session).draftPhotos, voice: voice) { model.session.ask($0) }
        }
    }
}

#Preview("iPhone 18 Pro") { ViewerPreview().themed() }
#Preview("iPhone SE", traits: .fixedLayout(width: 375, height: 667)) { ViewerPreview().themed() }
#Preview("Pro Max", traits: .fixedLayout(width: 440, height: 956)) { ViewerPreview().themed() }
#Preview("Landscape", traits: .landscapeLeft) { ViewerPreview().themed() }
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    ViewerPreview().themed().environment(\.horizontalSizeClass, .regular)
}
#Preview("AX5") { ViewerPreview().themed().dynamicTypeSize(.accessibility5) }
#Preview("Dark") { ViewerPreview().themed().preferredColorScheme(.dark) }
#Preview("Streaming") { ViewerPreview(state: .streaming).themed() }
#Preview("Branch") { ViewerPreview(state: .branch).themed() }
#Preview("Collapsed") { ViewerPreview(detent: .collapsed).themed() }
#Preview("Expanded") { ViewerPreview(detent: .expanded).themed() }
#Preview("Idle") { ViewerPreview(state: .idle).themed() }

