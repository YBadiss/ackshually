import SwiftUI

/// What's over (or beside) a rulebook while there is an answer, or one on its way; and the ask bar under it, always there.
struct AnswerPanel: View {
    var model: ViewerModel
    var placement: AnswerPlacement
    /// The heights the sheet is sized from: the answer's, the bar's.
    var onMetrics: (AnswerMetrics) -> Void = { _ in }
    var onBarHeight: (CGFloat) -> Void = { _ in }
    @Environment(\.theme) private var theme

    var body: some View {
        AnswerContent(model: model, placement: placement, onMetrics: onMetrics)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                GameAskBar(model: model)
                    .padding(.horizontal, theme.spacing.xl)
                    .padding(.vertical, theme.spacing.m)
                    .background(theme.colors.sheet, ignoresSafeAreaEdges: .bottom)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { onBarHeight($0) }
            }
    }
}

#Preview { AnswerPanel(model: Fixtures.model(), placement: .sheet(.medium)).themeBackground(\.sheet).themed() }
