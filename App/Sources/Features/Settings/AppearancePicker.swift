import SwiftUI

/// Settings → Appearance: System, Light or Dark, as a segmented control (the one setting everyone has).
struct AppearancePicker: View {
    @Binding var selection: AppearanceSetting

    var body: some View {
        Picker("Appearance", selection: $selection) {
            ForEach(AppearanceSetting.allCases) { Text($0.title).tag($0) }
        }
        .pickerStyle(.segmented)
        .accessibilityIdentifier("appearancePicker")
    }
}

#Preview("System") {
    @Previewable @State var selection = AppearanceSetting.system
    Form { AppearancePicker(selection: $selection) }.themed()
}
#Preview("Dark, AX5") {
    @Previewable @State var selection = AppearanceSetting.dark
    Form { AppearancePicker(selection: $selection) }.themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
