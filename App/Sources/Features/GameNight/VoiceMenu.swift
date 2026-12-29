import SwiftUI

/// Who speaks in Game Night, at the bottom of its page; picking one lets you hear it.
struct VoiceMenu: View {
    @Binding var choice: VoiceChoice
    @Environment(\.theme) private var theme

    var body: some View {
        Menu {
            Picker("Voice", selection: $choice) {
                ForEach(VoiceChoice.allCases, id: \.self) { name($0).tag($0) }
            }
        } label: {
            Label { name(choice) } icon: { Image(systemName: "person.wave.2") }
                .padding(theme.spacing.s)
                .contentShape(.rect)
        }
        .tint(theme.colors.onCover)
        .accessibilityLabel(Text("Voice"))
        .accessibilityValue(name(choice))
        .accessibilityIdentifier("voiceMenu")
    }

    private func name(_ v: VoiceChoice) -> Text {
        switch v {
        case .woman: Text("Woman", comment: "Game Night: whose voice speaks")
        case .man: Text("Man", comment: "Game Night: whose voice speaks")
        }
    }
}

#Preview {
    @Previewable @State var choice = VoiceChoice.woman
    VoiceMenu(choice: $choice).padding().background(.brown).themed()
}
