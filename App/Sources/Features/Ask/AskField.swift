import SwiftUI
import AckshuallyCore

/// S3 ask field: type and send (always available), hold the mic = live transcript (release
/// sends, slide left cancels), tap the mic = dictation into the field. The camera in front adds photos (#192).
/// - `.floating`: the bottom field over the PDF, Liquid Glass (like the iOS 26 bottom search field).
/// - `.inline`: the follow-up field on the answer sheet (filled, no glass on the sheet).
struct AskField: View {
    enum Style { case floating, inline }

    @Binding var text: String
    /// Wait in the box for the question.
    @Binding var photos: [QuestionPhoto]
    var voice: AskController
    var placeholder: LocalizedStringKey = "What are we arguing about?"
    var style: Style = .floating
    var onSend: (String) -> Void
    @Environment(\.theme) private var theme
    @FocusState private var focused: Bool
    @State private var width: CGFloat = 0
    @ScaledMetric private var photoSide = 72.0

    private var holding: Bool { voice.mode == .holding }
    private var hasText: Bool { !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.s) {
            if holding { HoldToTalkPanel(transcript: voice.transcript) }
            if !photos.isEmpty {
                HStack(spacing: theme.spacing.s) {
                    ForEach(photos) { photo in
                        QuestionPhotoView(photos: [photo]) { photos.removeAll { $0.id == photo.id } }.frame(maxWidth: photoSide)
                    }
                }
                .padding([.horizontal, .top], theme.spacing.m)
            }
            // The mic keeps one identity across modes so a hold gesture isn't interrupted.
            HStack(alignment: .center, spacing: theme.spacing.xs) {
                if holding {
                    SlideToCancelHint(cancelArmed: voice.cancelArmed)
                    Spacer()
                    Waveform(level: voice.level)
                } else {
                    camera
                    field
                    if voice.mode == .dictating { Waveform(level: voice.level) }
                }
                if hasText, voice.mode == .idle { sendButton } else { mic }
            }
            if let e = voice.error {
                Text(e).font(theme.font.footnote).foregroundStyle(theme.colors.warning)
            }
        }
        .font(theme.font.field)
        .padding(.horizontal, theme.spacing.xs)
        .padding(.vertical, theme.spacing.xxs)
        .modifier(AskFieldBackground(style: style, expanded: holding || !photos.isEmpty))
        .animation(.snappy, value: photos)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .onChange(of: text) { _, t in
            // Vertical text fields insert Return as a newline instead of submitting. Send the
            // cleaned text without writing it back first: two writes in one frame made SwiftUI
            // log "onChange(of: String) action tried to update multiple times per frame".
            guard t.contains("\n") else { return }
            let cleaned = t.replacingOccurrences(of: "\n", with: " ")
            if !submit(cleaned) { text = cleaned }
        }
        .onChange(of: voice.transcript) { _, _ in if let t = voice.dictatedText() { text = t } }
        .onChange(of: voice.speech.isRecording) { _, rec in if !rec { voice.recordingStopped() } }
        // Haptics (#30): the hold turns into recording, a slide arms or disarms cancel, release sends or cancels.
        .sensoryFeedback(.impact(weight: .light), trigger: holding) { _, now in now }
        .sensoryFeedback(.selection, trigger: voice.cancelArmed) { _, _ in holding }
        .sensoryFeedback(trigger: voice.holdEnded) { _, end in Haptics.holdEnded(end) }
    }

    private var camera: some View {
        AddPhotoButton(photos: $photos) {
            Image(systemName: "camera")
                .foregroundStyle(theme.colors.secondaryLabel)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                .contentShape(.rect)
        }
    }

    private var field: some View {
        // The prompt in secondaryLabel: the system placeholder grey was too faint over glass on a page (#48).
        TextField(text: $text, prompt: Text(placeholder).foregroundStyle(theme.colors.secondaryLabel), axis: .vertical) {
            Text(placeholder)
        }
            .lineLimit(1...4)
            .foregroundStyle(theme.colors.label)
            .focused($focused)
            .submitLabel(.send)
            .onSubmit(send)
            .accessibilityIdentifier(style == .inline ? "followUpField" : "askField")
    }

    private var mic: some View {
        PushToTalkButton(
            isDictating: voice.mode == .dictating, isHolding: holding,
            onPress: {
                if voice.mode == .idle { focused = false }
                voice.pressBegan(holdDelay: theme.layout.holdToTalkDelay)
            },
            onDrag: { voice.dragChanged(dx: $0, cancelThreshold: width * theme.layout.slideToCancelFraction) },
            onRelease: {
                if let said = voice.pressEnded(currentText: text) { onSend(said) }
                if voice.mode == .idle, hasText { focused = true }
            },
            onActivate: { voice.toggleDictation(currentText: text) })
    }

    private var sendButton: some View {
        Button(action: send) {
            Label("Send", systemImage: "arrow.up.circle.fill")
                .labelStyle(.iconOnly)
                .font(.title2)
                .symbolRenderingMode(.hierarchical)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                .contentShape(.rect)
        }
        .buttonStyle(.borderless)
        .accessibilityIdentifier("send")
    }

    private func send() { submit(text) }

    /// Sends `raw`; false when there is nothing to send.
    @discardableResult
    private func submit(_ raw: String) -> Bool {
        let q = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return false }
        voice.stopDictation()
        focused = false
        onSend(q)
        return true
    }
}

private struct AskFieldPreview: View {
    @State var text: String
    @State var photos: [QuestionPhoto] = []
    var style: AskField.Style = .floating
    @State private var voice = AskController()
    var body: some View {
        AskField(text: $text, photos: $photos, voice: voice, style: style) { _ in }
    }
}

#Preview("Floating") {
    VStack(spacing: 16) {
        AskFieldPreview(text: "")
        AskFieldPreview(text: "Can I keep unused energy with a Battery?")
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .bottom)
    .background(Fixtures.pageBackdrop)
    .themed()
}

#Preview("With photos") {
    VStack(spacing: 16) {
        AskFieldPreview(text: "Can red build here?", photos: Fixtures.photos)
        AskFieldPreview(text: "", photos: [Fixtures.photo], style: .inline)
    }
    .padding()
    .themed()
}

#Preview("Inline") {
    AskFieldPreview(text: "", style: .inline)
        .padding()
        .themeBackground(\.sheet)
        .themed()
}

#Preview("AX5") {
    AskFieldPreview(text: "Can I keep unused energy with a Battery?")
        .padding()
        .background(Fixtures.pageBackdrop)
        .themed()
        .dynamicTypeSize(.accessibility5)
}

#Preview("Dark") {
    AskFieldPreview(text: "")
        .padding()
        .frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.pageBackdrop)
        .themed()
        .preferredColorScheme(.dark)
}
