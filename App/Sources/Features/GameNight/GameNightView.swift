import SwiftUI

/// S18 · Game Night: the phone in the middle of the table. A line or two on top (what it heard), the big button, and,
/// once there is an answer, Say It Again and Show Me; the photos for the next question and whose voice it is, under them. The answer itself is only heard. Dark in both appearances, in the
/// colour of the game's cover, so it doesn't light up the table. In landscape the button is beside the text.
struct GameNightView: View {
    var content: GameNightContent
    var level: Float = 0
    /// The cover's colour (nil: the theme's).
    var tint: UIColor?
    @Binding var voice: VoiceChoice
    var actions: GameNightActions
    @Environment(\.theme) private var theme
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @Environment(\.dynamicTypeSize) private var typeSize

    private var isLandscape: Bool { verticalSizeClass == .compact }

    var body: some View {
        let layout = isLandscape ? AnyLayout(HStackLayout(spacing: theme.spacing.xxl)) : AnyLayout(VStackLayout(spacing: theme.spacing.xl))
        layout {
            VStack(spacing: theme.spacing.xl) {
                VStack(spacing: theme.spacing.m) {
                    // With very big text, the buttons under an answer need its room.
                    if !content.photos.isEmpty, !typeSize.isAccessibilitySize {
                        QuestionPhotoView(photos: content.photos)
                            .containerRelativeFrame(.vertical) { length, _ in length * (isLandscape ? 0.18 : 0.09) }
                    }
                    GameNightLines(content: content)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: isLandscape ? .center : .bottom)
                if isLandscape { buttons }
            }
            VStack(spacing: theme.spacing.xl) {
                TalkButton(state: content.state, level: level, press: actions.press, release: actions.release, cancel: actions.cancelPress)
                    .containerRelativeFrame([.horizontal, .vertical]) { length, axis in
                        length * (axis == .horizontal ? (isLandscape ? 0.4 : 0.66) : (isLandscape ? 0.6 : 0.4))
                    }
                TalkHint(state: content.state)
            }
            if !isLandscape {
                buttons.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        // The text is big for everyone; past this it would push the button off the screen.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .padding(theme.spacing.sheetMargin)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .foregroundStyle(theme.colors.onCover)
        .background { backdrop }
        .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        .toolbarColorScheme(.dark, for: .navigationBar)
        .environment(\.colorScheme, .dark)
        .sensoryFeedback(trigger: content.state) { old, new in Haptics.gameNight(from: old, to: new) }
        .animation(.snappy, value: content.state)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("gameNight")
    }

    private var buttons: some View {
        // From roomy to small screens and big text: the voice's name goes, then everything is side by side,
        // and photos for the next question take the place of the last answer's buttons.
        ViewThatFits(in: .vertical) {
            VStack(spacing: theme.spacing.s) { answerButtons; tray; voiceMenu }
            VStack(spacing: theme.spacing.m) { answerButtons; HStack(spacing: theme.spacing.m) { tray; shortVoiceMenu } }
            if content.waiting.isEmpty {
                HStack(spacing: theme.spacing.m) { answerButtons; VStack(spacing: theme.spacing.s) { tray; shortVoiceMenu } }
            } else {
                tray
            }
        }
    }

    private var answerButtons: some View {
        GameNightButtons(state: content.state, onSayAgain: actions.sayAgain, onShowMe: actions.showMe, onRetry: actions.retry)
    }

    /// While they talk or wait, changing something would cut in.
    private var isTaken: Bool { content.isListening || content.state == .checking }

    @ViewBuilder private var tray: some View {
        if !isTaken || !content.waiting.isEmpty {
            PhotoTray(photos: Binding { content.waiting } set: { actions.setPhotos($0) }, isLocked: isTaken)
        }
    }

    @ViewBuilder private var voiceMenu: some View {
        if !isTaken { VoiceMenu(choice: $voice).lineLimit(1) }
    }

    /// Makes way for the photos.
    @ViewBuilder private var shortVoiceMenu: some View {
        if content.waiting.isEmpty { voiceMenu.labelStyle(.iconOnly) }
    }

    private var backdrop: some View {
        let c = tint.map(Color.init(uiColor:)) ?? theme.colors.heroFallback
        return LinearGradient(colors: [c.mix(with: .black, by: 0.3), c.mix(with: .black, by: 0.8)], startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
    }
}

#Preview("Ready") { GameNightFixtures.screen(.ready) }
#Preview("Listening") { GameNightFixtures.screen(.listening) }
#Preview("Checking") { GameNightFixtures.screen(.checking) }
#Preview("Speaking") { GameNightFixtures.screen(.speaking) }
#Preview("Answered") { GameNightFixtures.screen(.answered) }
#Preview("Nothing heard") { GameNightFixtures.screen(.missed) }
#Preview("Photos waiting") { GameNightFixtures.screen(.photos) }
#Preview("Photos answered, landscape", traits: .landscapeLeft) { GameNightFixtures.screen(.photosAnswered) }
#Preview("Failed") { GameNightFixtures.screen(.failed) }
#Preview("Answered, landscape", traits: .landscapeLeft) { GameNightFixtures.screen(.answered) }
#Preview("Answered, AX5") { GameNightFixtures.screen(.answered).dynamicTypeSize(.accessibility5) }
#Preview("Listening, small iPhone", traits: .fixedLayout(width: 320, height: 568)) { GameNightFixtures.screen(.listening) }
#Preview("Answered, iPad", traits: .fixedLayout(width: 1024, height: 1366)) { GameNightFixtures.screen(.answered) }
#Preview("Answered, French") { GameNightFixtures.screen(.answered).previewInFrench() }
