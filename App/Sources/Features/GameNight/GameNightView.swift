import SwiftUI

/// S18 · Game Night: the phone in the middle of the table. A line or two on top (what it heard), the big button, and,
/// once there is an answer, Say It Again and Show Me; whose voice it is, under them. The answer itself is only heard. Dark in both appearances, in the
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

    private var isLandscape: Bool { verticalSizeClass == .compact }

    var body: some View {
        let layout = isLandscape ? AnyLayout(HStackLayout(spacing: theme.spacing.xxl)) : AnyLayout(VStackLayout(spacing: theme.spacing.xl))
        layout {
            VStack(spacing: theme.spacing.xl) {
                GameNightLines(content: content)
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
        // Big text on a small screen: the voice's icon goes beside the buttons.
        ViewThatFits(in: .vertical) {
            VStack(spacing: theme.spacing.m) { answerButtons; voiceMenu }
            HStack(spacing: theme.spacing.m) { answerButtons; voiceMenu.labelStyle(.iconOnly) }
        }
    }

    private var answerButtons: some View {
        GameNightButtons(state: content.state, onSayAgain: actions.sayAgain, onShowMe: actions.showMe, onRetry: actions.retry)
    }

    /// Not while they talk or wait: it would cut in.
    @ViewBuilder private var voiceMenu: some View {
        if !content.isListening, content.state != .checking { VoiceMenu(choice: $voice) }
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
#Preview("Failed") { GameNightFixtures.screen(.failed) }
#Preview("Answered, landscape", traits: .landscapeLeft) { GameNightFixtures.screen(.answered) }
#Preview("Answered, AX5") { GameNightFixtures.screen(.answered).dynamicTypeSize(.accessibility5) }
#Preview("Listening, small iPhone", traits: .fixedLayout(width: 320, height: 568)) { GameNightFixtures.screen(.listening) }
#Preview("Answered, iPad", traits: .fixedLayout(width: 1024, height: 1366)) { GameNightFixtures.screen(.answered) }
#Preview("Answered, French") { GameNightFixtures.screen(.answered).previewInFrench() }
