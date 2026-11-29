import SwiftUI

/// One step: a symbol and a word, coloured by where it is.
struct StepChip: View {
    var step: FindOnlineModel.Step
    var state: FindOnlineModel.StepState
    @Environment(\.theme) private var theme

    private var symbol: String {
        switch state {
        case .waiting: "circle"
        case .working: "circle.dotted"
        case .done: "checkmark.circle.fill"
        case .skipped: "minus.circle"
        case .failed: "xmark.circle.fill"
        }
    }

    private var color: Color {
        switch state {
        case .waiting, .skipped: theme.colors.tertiaryLabel
        case .working: theme.colors.tint
        case .done: theme.colors.stated
        case .failed: theme.colors.destructive
        }
    }

    var body: some View {
        Label(FindOnlineContent.label(step, state), systemImage: symbol)
            .font(theme.font.tileDetail)
            .foregroundStyle(color)
            .padding(.horizontal, theme.spacing.s)
            .padding(.vertical, theme.spacing.xxs)
            .background(theme.colors.groupedBackground, in: .capsule)
            .symbolEffect(.pulse, isActive: { if case .working = state { true } else { false } }())
            .accessibilityIdentifier("step-\(step.rawValue)")
    }
}

#Preview("States") {
    VStack(alignment: .leading) {
        StepChip(step: .download, state: .working(0.4))
        StepChip(step: .shrink, state: .done("96 MB → 18 MB"))
        StepChip(step: .shrink, state: .skipped)
        StepChip(step: .read, state: .waiting)
        StepChip(step: .sort, state: .failed)
    }
    .padding().themed()
}
