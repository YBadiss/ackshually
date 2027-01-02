import SwiftUI

/// The answer on compact screens, a system sheet. The short answer has one height, its own. After See the Rule (S5/S7/S9),
/// three detents sized from the content (collapsed = verdict + proof line, medium = + step cards and branches, large = all),
/// background interaction up to medium so the PDF stays pinchable and pannable under it, and no
/// swipe-to-dismiss (the header's close button closes). Reports the height of the detent it is
/// on (or heading to) so the PDF can center evidence in the part of the page that stays visible,
/// moving together with the sheet instead of after it settles.
///
/// The detent heights hold still while an answer streams: they are taken from the first layout
/// (header + loading card, both laid out from the first token) and frozen until the
/// answer is done; then they fit the finished content once (late branch rows in, the loading
/// card's reserved height out), animated. Re-measuring on every streamed event made the sheet shrink under the
/// verdict and grow back each time (owner, 2026-11-22: "the panel hides and reappears").
///
/// Every height is another detent to the system: without the one it sits on, the sheet falls to the collapsed
/// height before going to the new one. So the detents being left stay in the set until the sheet has moved.
struct AnswerSheet: View {
    var model: ViewerModel
    /// Window height, for capping the detents.
    var containerHeight: CGFloat
    /// The window's bottom safe area (home indicator, without the keyboard). The system adds it under every detent, so the
    /// detents leave it out, and what the sheet covers counts it. The window's and not the sheet's own: on iOS 26 the
    /// sheet's changes while it moves, and as part of the detent heights it moved the sheet again, for ever (#134).
    var bottomInset: CGFloat
    /// Height of the selected detent, from the window bottom: what the sheet covers once settled
    /// (nil until both detents are measured).
    var onCoveredChange: (CGFloat?) -> Void
    @Environment(\.theme) private var theme
    /// Latest content heights.
    @State private var measured = AnswerMetrics()
    /// Heights the detents use: frozen while streaming, fitted to the content otherwise.
    @State private var metrics = AnswerMetrics()
    @Environment(\.dynamicTypeSize) private var typeSize
    /// The detents the sheet is moving away from.
    @State private var departed: Set<PresentationDetent> = []
    @State private var shortHeight: CGFloat = 0
    @State private var barHeight: CGFloat = 0

    var body: some View {
        AnswerPanel(model: model, placement: .sheet(model.detent),
                    onShortHeight: { h in moving { shortHeight = h } },
                    onMetrics: { m in
                        // The question line only shows when expanded; keep the smaller detents' sizes.
                        if model.detent != .expanded, m != measured { measured = m; resize() }
                    },
                    onBarHeight: { h in moving { barHeight = h } })
        .onChange(of: model.session.isBusy) { resize() }
        .onChange(of: typeSize) { metrics = measured }
        // The next whole answer is measured afresh; until it is, the sheet keeps the short one's height.
        .onChange(of: model.seesRule) { _, sees in
            if !sees { moving { measured = AnswerMetrics(); metrics = measured } }
        }
        .onChange(of: isMeasured ? coveredHeight : nil, initial: true) { _, h in onCoveredChange(h) }
        .presentationDetents(detents, selection: selection)
        .presentationBackgroundInteraction(.enabled(upThrough: showsWhole ? medium : short))
        .presentationBackground(theme.colors.sheet)
        .presentationDragIndicator(.visible)
        .presentationContentInteraction(.resizes)
        .interactiveDismissDisabled()
        .task(id: departed) {
            guard !departed.isEmpty, (try? await Task.sleep(for: theme.layout.sheetSettleDelay)) != nil else { return }
            departed = []
        }
        // #69: popped, the viewer's sheet disappears at once; UIKit only dismisses it once the pop has finished.
        .background { SheetVisibility(hidden: model.presentation.sheetLeaving) }
        .viewerDialogs(model: model, active: true)
    }

    private func resize() {
        moving { metrics = metrics.next(measured: measured, streaming: model.session.isBusy) }
    }

    /// A change of height: the sheet moves from the detent it is on.
    private func moving(_ change: () -> Void) {
        let before = selected
        change()
        if selected != before { departed.insert(before) }
    }

    /// The whole answer, once it has been laid out.
    private var showsWhole: Bool { model.seesRule && metrics.isSized }
    private var isMeasured: Bool { showsWhole || shortHeight > 0 }

    private var selected: PresentationDetent {
        guard showsWhole else { return short }
        return switch model.detent {
        case .collapsed: collapsed
        case .medium: medium
        case .expanded: .large
        }
    }

    /// Fallback before the first measurement.
    private static let unmeasuredFraction: CGFloat = 0.22

    /// Heights from the window's bottom edge, in whole points. Measured heights drift in their last bits as the keyboard and the
    /// sheet move the content (141.0484363383815, then 141.04843633838152), and each value is a new `.height`
    /// detent: SwiftUI logged "A presentation preference is rapidly switching between values" and dropped the
    /// update (console check, 2026-11-24). Rounded up so the content still fits.
    private var collapsedHeight: CGFloat {
        (min(metrics.collapsed + theme.spacing.s, containerHeight * theme.layout.sheetCollapsedMaxFraction) + barHeight + bottomInset)
            .rounded(.up)
    }

    private var shortDetentHeight: CGFloat {
        guard shortHeight > 0 else { return containerHeight * Self.unmeasuredFraction }
        return min(shortHeight + theme.spacing.s + barHeight + bottomInset, containerHeight * theme.layout.sheetMediumMaxFraction).rounded(.up)
    }

    /// Same as collapsed until there is more than the header (S4: before the cards arrive).
    private var mediumHeight: CGFloat {
        guard metrics.medium > metrics.collapsed + theme.spacing.xl else { return collapsedHeight }
        return min(metrics.medium + barHeight + bottomInset, containerHeight * theme.layout.sheetMediumMaxFraction).rounded(.up)
    }

    private var short: PresentationDetent { .height(shortDetentHeight - bottomInset) }
    private var collapsed: PresentationDetent { .height(collapsedHeight - bottomInset) }
    private var medium: PresentationDetent { .height(mediumHeight - bottomInset) }

    /// The large detent hides the PDF: keep it framed for medium, where the sheet comes back to,
    /// instead of re-centering it into the sliver above a full-height sheet.
    private var coveredHeight: CGFloat {
        !showsWhole ? shortDetentHeight : model.detent == .collapsed ? collapsedHeight : mediumHeight
    }

    private var detents: Set<PresentationDetent> {
        departed.union(showsWhole ? [collapsed, medium, .large] : [short])
    }

    private var selection: Binding<PresentationDetent> {
        Binding { selected } set: { d in
            guard showsWhole else { return }
            if d == .large { model.detent = .expanded } else if d == medium { model.detent = .medium } else if d == collapsed { model.detent = .collapsed }
        }
    }
}

/// The system sheet over a page backdrop, at its measured detents.
private struct AnswerSheetPreview: View {
    var model: ViewerModel
    var body: some View {
        Fixtures.pageBackdrop
            .sheet(isPresented: .constant(true)) {
                AnswerSheet(model: model, containerHeight: 874, bottomInset: 34) { _ in }.themed()
            }
    }
}

#Preview("Short") { AnswerSheetPreview(model: Fixtures.model(seesRule: false)).themed() }
#Preview("Medium") { AnswerSheetPreview(model: Fixtures.model()).themed() }
#Preview("Streaming") { AnswerSheetPreview(model: Fixtures.model(.streaming)).themed() }
#Preview("Collapsed") { AnswerSheetPreview(model: Fixtures.model(detent: .collapsed)).themed() }
#Preview("Branch, dark") { AnswerSheetPreview(model: Fixtures.model(.branch)).themed().preferredColorScheme(.dark) }
#Preview("AX5") { AnswerSheetPreview(model: Fixtures.model()).themed().dynamicTypeSize(.accessibility5) }
#Preview("French") { AnswerSheetPreview(model: Fixtures.model()).themed().previewInFrench() }
#Preview("French, AX5") { AnswerSheetPreview(model: Fixtures.model()).themed().dynamicTypeSize(.accessibility5).previewInFrench() }
