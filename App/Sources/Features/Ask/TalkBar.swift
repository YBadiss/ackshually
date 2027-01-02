import SwiftUI
import AckshuallyCore

/// Under the meeple: the big microphone in the middle, hold it or tap it, and a small camera beside it (under it with
/// `isVertical`: landscape). Photos wait above for the next question.
struct TalkBar: View {
    var content: AskContent
    @Binding var photos: [QuestionPhoto]
    var isVertical = false
    var level: () -> Float = { 0 }
    var actions: TalkActions
    @Environment(\.theme) private var theme

    private var face: TalkButton.Face {
        if content.isListening { .listening } else if content.canHush { .stop } else { .microphone }
    }

    var body: some View {
        VStack(spacing: theme.spacing.l) {
            if !photos.isEmpty { WaitingPhotos(photos: $photos, isLocked: content.isListening) }
            Group {
                if isVertical {
                    VStack(spacing: theme.spacing.xl) { microphone; camera }
                } else {
                    HStack(spacing: theme.spacing.xxl) {
                        camera.frame(maxWidth: .infinity, alignment: .trailing)
                        microphone
                        // As wide as the camera's side: the microphone is in the middle.
                        Color.clear.frame(maxWidth: .infinity, maxHeight: 0)
                    }
                }
            }
            .disabled(content.isReading)
            .opacity(content.isReading ? 0.4 : 1)
        }
        .animation(.snappy, value: photos)
        .animation(.snappy, value: face)
        .sensoryFeedback(trigger: content.state) { Haptics.asking(from: $0, to: $1) }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("talkBar")
    }

    private var microphone: some View {
        TalkButton(face: face, level: level, press: actions.press, release: actions.release, cancel: actions.cancelPress)
            .frame(width: theme.size.talkButton)
    }

    private var camera: some View {
        AddPhotoButton(photos: $photos) {
            Image(systemName: "camera")
                .font(.title3)
                .foregroundStyle(theme.colors.onCover)
                .frame(width: theme.size.askBar, height: theme.size.askBar)
                .background(theme.colors.onCover.opacity(0.15), in: .circle)
                .contentShape(.circle)
        }
        .disabled(content.isListening)
    }
}

#Preview("States") {
    VStack(spacing: 40) {
        ForEach([AskFixtures.Moment.ready, .listening, .checking, .reading], id: \.self) {
            TalkBar(content: AskFixtures.content($0), photos: .constant([]), level: { 0.6 }, actions: .none)
        }
        TalkBar(content: AskFixtures.content(.ready), photos: .constant(Fixtures.photos), actions: .none)
    }
    .padding().frame(maxHeight: .infinity).background(.brown).themed()
}
