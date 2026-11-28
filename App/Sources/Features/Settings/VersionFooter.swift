import SwiftUI

/// The last line of Settings: which build this is ("Version 0.3.0 (42) · abc1234 · 28 Nov"), so a TestFlight build
/// can be told apart on the phone. Selectable, to paste into a bug report.
struct VersionFooter: View {
    var text: String

    var body: some View {
        Text(text)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
            .textSelection(.enabled)
            .accessibilityIdentifier("buildInfo")
    }
}

#Preview("TestFlight build") {
    VersionFooter(text: Fixtures.buildInfo.text(locale: Locale(identifier: "en_GB"))).padding().themed()
}
#Preview("Local build, AX5") {
    VersionFooter(text: BuildInfo(version: "0.3.0", build: "1", commit: "dev", date: nil).text())
        .padding().themed().dynamicTypeSize(.accessibility5)
}
