import SwiftUI
import AckshuallyCore

/// The one way to ask, the same on every screen of a game: the camera, the words, and the round button. Hold it to ask
/// out loud; once something is typed it sends. Photos wait in the bar and go with the next question, typed or said.
struct AskBar: View {
    enum Surface {
        /// On the app's own background.
        case filled
        /// Over a rulebook's page.
        case glass
    }

    var content: AskContent
    @Binding var text: String
    @Binding var photos: [QuestionPhoto]
    var surface = Surface.filled
    var level: () -> Float = { 0 }
    var actions: AskActions
    @Environment(\.theme) private var theme
    @FocusState private var isTyping: Bool
    /// The button went down on something typed: coming up sends it.
    @State private var sends = false
    @ScaledMetric(relativeTo: .body) private var photoSide = 64.0

    private var question: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var face: TalkButton.Face {
        if content.isListening { .listening } else if !question.isEmpty { .send } else if content.canHush { .stop } else { .microphone }
    }
    private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: theme.size.askBar / 2) }
    /// The button is a bit taller than the bar.
    private var overhang: CGFloat { (theme.size.talkButton - theme.size.askBar) / 2 }

    var body: some View {
        HStack(alignment: .bottom, spacing: theme.spacing.xs) {
            VStack(alignment: .leading, spacing: 0) {
                if !photos.isEmpty { waitingPhotos }
                HStack(alignment: .bottom, spacing: 0) {
                    camera
                    if content.isListening { listening } else { field }
                }
                .frame(minHeight: theme.size.askBar)
            }
            .padding(.leading, theme.spacing.s)
            .padding(.vertical, overhang)
            TalkButton(face: face, isChecking: content.state == .checking && face == .stop, level: level,
                       press: press, release: release, cancel: cancel)
                .frame(width: theme.size.talkButton)
        }
        .font(theme.font.field)
        .background { background.padding(.vertical, overhang) }
        .animation(.snappy, value: photos)
        .animation(.snappy, value: face)
        .onChange(of: text) { _, new in
            // Return adds a line to a vertical field instead of sending.
            guard new.contains("\n") else { return }
            let line = new.replacingOccurrences(of: "\n", with: " ")
            if line.contains(where: { !$0.isWhitespace }) { send(line) } else { text = "" }
        }
        .sensoryFeedback(trigger: content.state) { Haptics.asking(from: $0, to: $1) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("askBar")
    }

    // MARK: Parts

    private var waitingPhotos: some View {
        HStack(spacing: theme.spacing.m) {
            ForEach(photos) { photo in
                QuestionPhotoView(photos: [photo], onRemove: content.isListening ? nil : { photos.removeAll { $0.id == photo.id } })
                    .frame(maxWidth: photoSide)
                    .transition(.scale.combined(with: .opacity))
            }
        }
        .padding([.leading, .top], theme.spacing.m)
    }

    private var camera: some View {
        AddPhotoButton(photos: $photos) {
            Image(systemName: "camera")
                .font(.title3)
                .foregroundStyle(content.isListening ? theme.colors.onCover : theme.colors.secondaryLabel)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.askBar)
                .contentShape(.rect)
        }
        .disabled(content.isListening)
    }

    private var field: some View {
        // The prompt in secondaryLabel: the system placeholder grey was too faint over glass on a page (#48).
        TextField(text: $text, prompt: Text("Ask a question…").foregroundStyle(theme.colors.secondaryLabel), axis: .vertical) {
            Text("Ask a question…")
        }
        .lineLimit(1...4)
        .foregroundStyle(theme.colors.label)
        .focused($isTyping)
        .submitLabel(.send)
        .onSubmit { send(text) }
        .padding(.vertical, theme.spacing.l)
        .frame(minHeight: theme.size.askBar)
        .accessibilityIdentifier("askField")
    }

    private var listening: some View {
        Group {
            if content.state == .listening(tapToSend: true) { Text("Tap to ask") } else { Text("Let go to ask") }
        }
        .fontWeight(.semibold)
        .foregroundStyle(theme.colors.onCover)
        .frame(maxWidth: .infinity, minHeight: theme.size.askBar, alignment: .leading)
        .accessibilityIdentifier("listening")
    }

    @ViewBuilder private var background: some View {
        if content.isListening {
            shape.fill(theme.colors.recordButton.mix(with: .black, by: 0.45))
        } else {
            switch surface {
            case .filled: shape.fill(theme.colors.fieldFill)
            case .glass: Color.clear.legibleGlass(in: shape)
            }
        }
    }

    // MARK: The button

    private func press() {
        sends = face == .send
        guard !sends else { return }
        isTyping = false
        actions.press()
    }

    private func release() {
        if sends { send(text) } else { actions.release() }
    }

    private func cancel() {
        if !sends { actions.cancelPress() }
    }

    private func send(_ typed: String) {
        isTyping = false
        actions.send(typed)
    }
}

#Preview("States") {
    VStack(spacing: 20) { ForEach(AskFixtures.all, id: \.self) { AskFixtures.bar($0) } }
        .padding().themeBackground(\.sheet).themed()
}
#Preview("Typed, photos") {
    VStack(spacing: 20) {
        AskFixtures.bar(.ready, text: "Can I keep unused energy with a Battery?")
        AskFixtures.bar(.ready, photos: Fixtures.photos)
        AskFixtures.bar(.listening, photos: Fixtures.photos)
    }
    .padding().themeBackground(\.sheet).themed()
}
#Preview("Over a page") {
    AskFixtures.bar(.ready, surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.busyBackdrop).themed()
}
#Preview("Over a page, dark") {
    AskFixtures.bar(.ready, surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.pageBackdrop).themed().preferredColorScheme(.dark)
}
#Preview("AX5") {
    AskFixtures.bar(.ready, text: "Can I keep unused energy?").padding().themed().dynamicTypeSize(.accessibility5)
}
#Preview("French") { AskFixtures.bar(.ready).padding().themed().previewInFrench() }
