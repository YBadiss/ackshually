import SwiftUI

/// What's over (or beside) a rulebook while there is an answer: its short version, or all of it once See the Rule was
/// tapped; and the ask bar under it, always there.
struct AnswerPanel: View {
    var model: ViewerModel
    var placement: AnswerPlacement
    /// The heights the sheet is sized from: the short answer's, the whole one's, the bar's.
    var onShortHeight: (CGFloat) -> Void = { _ in }
    var onMetrics: (AnswerMetrics) -> Void = { _ in }
    var onBarHeight: (CGFloat) -> Void = { _ in }
    @Environment(\.theme) private var theme

    private var topMargin: CGFloat { placement == .inspector ? theme.spacing.xl : theme.spacing.sheetTop }

    var body: some View {
        Group {
            if model.seesRule {
                AnswerContent(model: model, placement: placement, onMetrics: onMetrics)
            } else {
                shortAnswer
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            GameAskBar(model: model)
                .padding(.horizontal, theme.spacing.xl)
                .padding(.vertical, theme.spacing.m)
                .background(theme.colors.sheet, ignoresSafeAreaEdges: .bottom)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { onBarHeight($0) }
        }
    }

    private var shortAnswer: some View {
        ScrollView {
            ShortAnswerPanel(content: model.asking.content, actions: AskActions(model) { withAnimation(.snappy) { model.seeRule() } },
                             onClose: { withAnimation(.snappy) { model.dismissSheet() } })
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { onShortHeight($0 + topMargin) }
        }
        .contentMargins(.horizontal, theme.spacing.sheetMargin, for: .scrollContent)
        .contentMargins(.top, topMargin, for: .scrollContent)
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
    }
}

#Preview("Short") { AnswerPanel(model: Fixtures.model(seesRule: false), placement: .sheet(.medium)).themeBackground(\.sheet).themed() }
#Preview("Whole") { AnswerPanel(model: Fixtures.model(), placement: .sheet(.medium)).themeBackground(\.sheet).themed() }
