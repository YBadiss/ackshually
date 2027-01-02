import SwiftUI

/// Wide screens (iPad, Mac, phone landscape): the answer in the trailing column beside the PDF (`AdaptiveViewerLayout`
/// sizes it).
struct AnswerInspector: View {
    var model: ViewerModel
    @Environment(\.theme) private var theme

    var body: some View {
        AnswerPanel(model: model, placement: .inspector)
            .background(theme.colors.sheet, ignoresSafeAreaEdges: .all)
    }
}

#Preview("Inspector", traits: .fixedLayout(width: 1024, height: 768)) {
    ViewerPreview().themed().environment(\.horizontalSizeClass, .regular)
}
