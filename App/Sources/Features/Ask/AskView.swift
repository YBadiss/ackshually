import SwiftUI
import AckshuallyCore

/// The ask screen, where a game opens: the meeple and what it says, above the ask bar. The longer the answer, the smaller
/// the meeple; past that the bubble scrolls. Dark in both appearances, in the colour of the game's cover, so it doesn't
/// light up the table. In landscape the meeple is beside its bubble.
struct AskView: View {
    var content: AskContent
    @Binding var text: String
    @Binding var photos: [QuestionPhoto]
    var suggestions: [String] = []
    /// The cover's colour (nil: the theme's).
    var tint: UIColor?
    var level: () -> Float = { 0 }
    var actions: AskActions
    @Environment(\.theme) private var theme
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Its feet go behind the bar, as if it stood there.
    private var standsBehindBar: CGFloat { theme.size.askBar / 2 + theme.spacing.m }
    private var isLandscape: Bool { verticalSizeClass == .compact }

    var body: some View {
        GeometryReader { geometry in
            stage(height: geometry.size.height)
                .frame(maxWidth: theme.layout.askMaxWidth)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        }
        .padding(.horizontal, theme.spacing.sheetMargin)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            AskBar(content: content, text: $text, photos: $photos, level: level, actions: actions)
                .frame(maxWidth: theme.layout.askMaxWidth)
                .padding(.horizontal, theme.spacing.xl)
                .padding(.vertical, theme.spacing.m)
                .frame(maxWidth: .infinity)
        }
        .background { backdrop }
        .environment(\.colorScheme, .dark)
        .animation(.snappy, value: content.state)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("askScreen")
    }

    @ViewBuilder private func stage(height: CGFloat) -> some View {
        if isLandscape {
            HStack(alignment: .bottom, spacing: theme.spacing.xxl) {
                bubble(tail: .trailing).frame(maxHeight: .infinity)
                meeple.frame(maxHeight: height * 0.8).padding(.bottom, -standsBehindBar)
            }
        } else {
            VStack(spacing: theme.spacing.xl) {
                // It takes the height it needs, and leaves the meeple at least its smallest size.
                bubble(tail: .bottom).layoutPriority(1)
                meeple.frame(minHeight: height * 0.16, maxHeight: height * 0.45).padding(.bottom, -standsBehindBar)
            }
        }
    }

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
            AskMessage(content: content, suggestions: suggestions, isLarge: true, actions: actions)
            if scrollsActions { messageActions }
        }
    }

    private var messageActions: some View { AskMessageActions(content: content, actions: actions) }

    private var meeple: some View { Meeple(mood: Meeple.Mood(content.state)) }

    private var backdrop: some View {
        let c = tint.map(Color.init(uiColor:)) ?? theme.colors.heroFallback
        return LinearGradient(colors: [c.mix(with: .black, by: 0.3), c.mix(with: .black, by: 0.8)], startPoint: .top, endPoint: .bottom)
            .ignoresSafeArea()
    }
}

#Preview("Ready") { AskFixtures.screen(.ready) }
#Preview("Chess") { AskFixtures.screen(.ready, suggestions: LibraryEntry.starterQuestions) }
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
