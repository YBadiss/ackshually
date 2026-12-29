import SwiftUI

/// Who speaks in Game Night, in its bar; picking one lets you hear it.
struct VoiceMenu: View {
    @Binding var choice: VoiceChoice

    var body: some View {
        Menu("Voice", systemImage: "person.wave.2") {
            Picker("Voice", selection: $choice) {
                Text("Woman", comment: "Game Night: whose voice speaks").tag(VoiceChoice.woman)
                Text("Man", comment: "Game Night: whose voice speaks").tag(VoiceChoice.man)
            }
        }
        .accessibilityIdentifier("voiceMenu")
    }
}

#Preview {
    @Previewable @State var choice = VoiceChoice.woman
    NavigationStack {
        Color.brown.toolbar { VoiceMenu(choice: $choice) }
    }
    .themed()
}
