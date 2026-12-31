import SwiftUI

/// The rest of the answer in the inspector (wide screens): all steps, assumptions, "Did that settle it?".
/// The sheet shows its own arrangement (`AnswerContent`).
struct FullAnswerSections: View {
    var model: ViewerModel
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.xl) {
            if !model.navigator.stepRows.isEmpty {
                StepListRows(rows: model.navigator.stepRows, current: model.navigator.focusedRow, onSelect: model.navigator.selectRow)
            }
            if let a = model.session.answer?.assumptions, !a.isEmpty { AssumptionRows(assumptions: a) }
            if let a = model.session.answer, a.complete, a.confidence != .needsMore {
                GroupedSection(title: "Did that settle it?") {
                    FeedbackButtons(rating: model.session.currentRating, onRate: model.session.rate)
                        .frame(maxWidth: .infinity)
                }
            }
        }
    }
}

#Preview {
    ScrollView { FullAnswerSections(model: Fixtures.model()).padding(.horizontal) }
        .themeBackground(\.sheet).themed()
}
#Preview("AX5, dark") {
    ScrollView { FullAnswerSections(model: Fixtures.model()).padding(.horizontal) }
        .themeBackground(\.sheet).themed()
        .dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
