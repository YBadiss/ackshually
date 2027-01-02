import SwiftUI
import AckshuallyCore

/// Talk: the meeple and what it says, above the microphone. The longer the answer, the smaller the meeple; past that the
/// bubble scrolls. Dark in both appearances, in the colour of the game's cover, so it doesn't
/// light up the table. In landscape the meeple is beside its bubble.
struct TalkView: View {
    var content: AskContent
    @Binding var photos: [QuestionPhoto]
    var suggestions: [String] = []
    /// The cover's colour (nil: the theme's).
    var tint: UIColor?
    var level: () -> Float = { 0 }
    var actions: TalkActions
    @Environment(\.theme) private var theme
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @Environment(\.dynamicTypeSize) private var typeSize

    private var isLandscape: Bool { verticalSizeClass == .compact }

    var body: some View {
        Group { if isLandscape { landscape } else { portrait } }
            .padding(.horizontal, theme.spacing.sheetMargin)
            .background { backdrop }
            .environment(\.colorScheme, .dark)
            .animation(.snappy, value: content.state)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("talkScreen")
    }

    private var portrait: some View {
        VStack(spacing: theme.spacing.l) {
            GeometryReader { geometry in
                VStack(spacing: theme.spacing.xl) {
                    // It takes the height it needs, and leaves the meeple at least its smallest size.
                    bubble(tail: .bottom).layoutPriority(1)
                    meeple.frame(minHeight: geometry.size.height * 0.2, maxHeight: geometry.size.height * 0.5)
                }
                .frame(maxWidth: theme.layout.askMaxWidth)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            }
            bar
        }
        .padding(.bottom, theme.spacing.l)
    }

    /// No height to spare: the microphone is at the side, by the thumb.
    private var landscape: some View {
        HStack(spacing: theme.spacing.xxl) {
            bubble(tail: .trailing).frame(maxWidth: theme.layout.askMaxWidth, maxHeight: .infinity)
            meeple.containerRelativeFrame(.horizontal) { width, _ in width * 0.2 }
            bar
        }
        .padding(.vertical, theme.spacing.s)
    }

    private var bar: some View { TalkBar(content: content, photos: $photos, isVertical: isLandscape, level: level, actions: actions) }

    private func bubble(tail: Edge) -> some View {
        SpeechBubble(tail: tail) {
            VStack(alignment: .leading, spacing: theme.spacing.m) {
                ViewThatFits(in: .vertical) {
                    words
                    ScrollView { words }.scrollBounceBehavior(.basedOnSize)
                }
                if !scrollsActions { messageActions }
            }
        }
    }

    /// What can be done with an answer stays in view while its words scroll, unless there is no room for both.
    private var scrollsActions: Bool { isLandscape && typeSize.isAccessibilitySize }

    private var words: some View {
        VStack(alignment: .leading, spacing: theme.spacing.m) {
            TalkMessage(content: content, suggestions: suggestions, actions: actions)
            if scrollsActions { messageActions }
        }
    }

    private var messageActions: some View { TalkMessageActions(content: content, actions: actions) }

    private var meeple: some View { Meeple(mood: Meeple.Mood(content.state)) }

    private var backdrop: some View {
        let c = tint.map(Color.init(uiColor:)) ?? theme.colors.heroFallback
        return LinearGradient(colors: [c.mix(with: .black, by: 0.3), c.mix(with: .black, by: 0.8)], startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
    }
}

#Preview("Ready") { AskFixtures.screen(.ready) }
#Preview("Chess") { AskFixtures.screen(.ready, suggestions: LibraryEntry.starterQuestions) }
#Preview("Reading a new book") { AskFixtures.screen(.reading) }
#Preview("Couldn't read it") { AskFixtures.screen(.unreadable) }
#Preview("Listening") { AskFixtures.screen(.listening) }
#Preview("Checking") { AskFixtures.screen(.checking) }
#Preview("Speaking") { AskFixtures.screen(.speaking) }
#Preview("Answered") { AskFixtures.screen(.answered) }
#Preview("Long answer") { AskFixtures.screen(.long) }
#Preview("Needs more") { AskFixtures.screen(.needsMore) }
#Preview("Nothing heard") { AskFixtures.screen(.missed) }
#Preview("Failed") { AskFixtures.screen(.failed) }
#Preview("Answered, landscape", traits: .landscapeLeft) { AskFixtures.screen(.answered) }
#Preview("Answered, AX5") { AskFixtures.screen(.answered).dynamicTypeSize(.accessibility5) }
#Preview("Answered, small iPhone", traits: .fixedLayout(width: 320, height: 568)) { AskFixtures.screen(.answered) }
#Preview("Answered, iPad", traits: .fixedLayout(width: 1024, height: 1366)) { AskFixtures.screen(.answered) }
#Preview("Ready, French") { AskFixtures.screen(.ready).previewInFrench() }
