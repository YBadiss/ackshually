import SwiftUI

/// The error header's buttons, icons (#102): Try Again (↻), plus Open Settings (gear) first when the failure is fixed there
/// (a rejected access token or API key). Laid out by the caller (row, or column when it doesn't fit).
struct FailureActions: View {
    var onRetry: () -> Void
    var onSettings: (() -> Void)?

    var body: some View {
        if let onSettings {
            Button("Open Settings", systemImage: "gearshape", action: onSettings)
                .labelStyle(.iconOnly)
                .buttonStyle(.borderedProminent)
                .accessibilityIdentifier("failureSettings")
            Button("Try Again", systemImage: "arrow.clockwise", action: onRetry)
                .labelStyle(.iconOnly)
                .buttonStyle(.bordered)
        } else {
            Button("Try Again", systemImage: "arrow.clockwise", action: onRetry)
                .labelStyle(.iconOnly)
                .buttonStyle(.borderedProminent)
        }
    }
}

#Preview {
    VStack(spacing: 24) {
        HStack { FailureActions(onRetry: {}, onSettings: {}) }
        HStack { FailureActions(onRetry: {}) }
    }
    .padding()
    .themed()
}
