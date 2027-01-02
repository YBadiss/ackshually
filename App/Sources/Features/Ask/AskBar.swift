import SwiftUI
import AckshuallyCore

/// Rules' way to ask: the camera, the words, and the button that sends. Photos wait in the bar and go with the question.
struct AskBar: View {
    enum Surface {
        /// On the app's own background.
        case filled
        /// Over a rulebook's page.
        case glass
    }

    @Binding var text: String
    @Binding var photos: [QuestionPhoto]
    /// A book in play isn't read yet: nothing can be asked.
    var isReading = false
    var surface = Surface.filled
    var onSend: (String) -> Void
    @Environment(\.theme) private var theme
    @FocusState private var isTyping: Bool

    private var prompt: LocalizedStringKey { isReading ? "Reading the rules…" : "Ask a question…" }
    private var hasWords: Bool { text.contains { !$0.isWhitespace } }
    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: theme.size.askBar / 2) }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !photos.isEmpty { WaitingPhotos(photos: $photos).padding([.leading, .top], theme.spacing.m) }
            HStack(alignment: .bottom, spacing: 0) {
                camera
                field
                SendButton(isEnabled: hasWords && !isReading) { send(text) }
            }
            .frame(minHeight: theme.size.askBar)
        }
        .padding(.horizontal, theme.spacing.s)
        .font(theme.font.field)
        .background { background }
        .disabled(isReading)
        .animation(.snappy, value: photos)
        .onChange(of: text) { _, new in
            // Return adds a line to a vertical field instead of sending.
            guard new.contains("\n") else { return }
            let line = new.replacingOccurrences(of: "\n", with: " ")
            if line.contains(where: { !$0.isWhitespace }) { send(line) } else { text = "" }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("askBar")
    }

    private var camera: some View {
        AddPhotoButton(photos: $photos) {
            Image(systemName: "camera")
                .font(.title3)
                .foregroundStyle(theme.colors.secondaryLabel)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.askBar)
                .contentShape(.rect)
        }
    }

    private var field: some View {
        // The prompt in secondaryLabel: the system placeholder grey was too faint over glass on a page (#48).
        TextField(text: $text, prompt: Text(prompt).foregroundStyle(theme.colors.secondaryLabel), axis: .vertical) { Text(prompt) }
            .lineLimit(1...4)
            .foregroundStyle(theme.colors.label)
            .focused($isTyping)
            .submitLabel(.send)
            .onSubmit { send(text) }
            .padding(.vertical, theme.spacing.l)
            .frame(minHeight: theme.size.askBar)
            .accessibilityIdentifier("askField")
    }

    @ViewBuilder private var background: some View {
        switch surface {
        case .filled: shape.fill(theme.colors.fieldFill)
        case .glass: Color.clear.legibleGlass(in: shape)
        }
    }

    private func send(_ typed: String) {
        isTyping = false
        onSend(typed)
    }
}

#Preview("States") {
    VStack(spacing: 20) {
        AskFixtures.bar()
        AskFixtures.bar(text: "Can I keep unused energy with a Battery?")
        AskFixtures.bar(photos: Fixtures.photos)
        AskFixtures.bar(isReading: true)
    }
    .padding().themeBackground(\.sheet).themed()
}
#Preview("Over a page") {
    AskFixtures.bar(surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.busyBackdrop).themed()
}
#Preview("Over a page, dark") {
    AskFixtures.bar(surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.pageBackdrop).themed().preferredColorScheme(.dark)
}
#Preview("AX5") { AskFixtures.bar(text: "Can I keep unused energy?").padding().themed().dynamicTypeSize(.accessibility5) }
#Preview("French") { AskFixtures.bar().padding().themed().previewInFrench() }
