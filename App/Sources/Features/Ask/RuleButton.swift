import SwiftUI

/// "See the Rule · p.12": from the short answer to the whole one, where it's written.
struct RuleButton: View {
    var rule: RuleLink
    var action: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Button(action: action) {
            Label(rule.label, systemImage: "book")
                .foregroundStyle(theme.colors.onCover)
                .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                .minimumScaleFactor(0.8)
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.capsule)
        .controlSize(.large)
        // The mic's red, the same in the dark: white reads on it, not on the dark tint.
        .tint(theme.colors.recordButton)
        .fontWeight(.semibold)
        .accessibilityIdentifier("seeRule")
    }
}

#Preview {
    VStack {
        RuleButton(rule: RuleLink(kind: .rule, page: "p.12")) {}
        RuleButton(rule: RuleLink(kind: .count)) {}
        RuleButton(rule: RuleLink(kind: .steps)) {}
    }
    .padding().themed()
}
