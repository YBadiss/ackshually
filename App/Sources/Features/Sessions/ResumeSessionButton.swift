import SwiftUI

/// Where the ask field is in a past session's viewer (S12): it can't be asked in until it is resumed. A Liquid Glass
/// control over the PDF, like the ask field it stands in for.
struct ResumeSessionButton: View {
    var action: () -> Void
    @Environment(\.theme) private var theme

    var body: some View {
        Button(action: action) {
            Label("Resume Session", systemImage: "play.fill")
                .font(theme.font.field.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: theme.size.minTapTarget)
        }
        .buttonStyle(.glass)
        .accessibilityHint("Makes this the game's ongoing session, so you can ask again")
        .accessibilityIdentifier("resumeSession")
    }
}

#Preview {
    ZStack(alignment: .bottom) {
        Fixtures.pageBackdrop
        ResumeSessionButton {}.padding()
    }
    .themed()
}
#Preview("AX5, dark") {
    ZStack(alignment: .bottom) {
        Fixtures.pageBackdrop
        ResumeSessionButton {}.padding()
    }
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
