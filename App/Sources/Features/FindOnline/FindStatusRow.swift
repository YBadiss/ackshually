import SwiftUI

/// The line above Find Online's results (S15): what the search is doing, nothing found, or why it failed (with a Try
/// Again icon as its own button, so VoiceOver reaches it).
struct FindStatusRow: View {
    var text: String
    var isWorking: Bool
    var isFailure: Bool
    /// nil: no Try Again.
    var onRetry: (() -> Void)?
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: theme.spacing.l) {
            HStack(spacing: theme.spacing.l) {
                if isWorking {
                    ProgressView()
                } else if isFailure {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .foregroundStyle(theme.colors.destructive)
                        .accessibilityHidden(true)
                }
                Text(text)
                    .font(theme.font.rowValue)
                    .foregroundStyle(isFailure ? theme.colors.label : theme.colors.secondaryLabel)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("findStatus")
            if let onRetry {
                Button("Try Again", systemImage: "arrow.clockwise", action: onRetry)
                    .labelStyle(.iconOnly)
                    .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                    .contentShape(.rect)
                    .buttonStyle(.borderless)
                    .accessibilityIdentifier("findRetry")
            }
        }
    }
}

#Preview("States") {
    List {
        FindStatusRow(text: "Reading woodlandgames.example…", isWorking: true, isFailure: false, onRetry: nil)
        FindStatusRow(text: "No official rulebooks found. Check the name, or add the PDF yourself.", isWorking: false, isFailure: false, onRetry: nil)
        FindStatusRow(text: "No connection. Try again.", isWorking: false, isFailure: true, onRetry: {})
    }
    .themed()
}
#Preview("AX5, dark") {
    List { FindStatusRow(text: "No connection. Try again.", isWorking: false, isFailure: true, onRetry: {}) }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
