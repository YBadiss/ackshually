import SwiftUI

/// The ongoing session at the top of a game page (S13): its books as a pile of covers on a backdrop taken from the
/// top cover, "Started tonight · 6 questions", "With Riverfolk and Underworld", then Continue (▶, white), Game Night (🎙) and End (■) as icons.
/// The backdrop runs up under the navigation bar. It looks the same in dark mode: its colours come from the cover.
/// Landscape on a phone puts the pile beside the text.
struct SessionHero: View {
    var session: GamePageContent.Session
    var covers: [UIImage?]
    var isOpening: Bool
    var onContinue: () -> Void
    var onGameNight: () -> Void = {}
    var onEnd: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var coverTint: UIColor?

    private var backdrop: Color { coverTint.map(Color.init(uiColor:)) ?? theme.colors.heroFallback }

    private var layout: AnyLayout {
        verticalSizeClass == .compact
            ? AnyLayout(HStackLayout(spacing: theme.spacing.xxl))
            : AnyLayout(VStackLayout(spacing: theme.spacing.xl))
    }

    var body: some View {
        layout {
            CoverPile(covers: covers, hiddenCount: session.hiddenBookCount)
                .accessibilityIdentifier("sessionPile")
            VStack(spacing: theme.spacing.xl) {
                lines
                buttons
            }
            .frame(maxWidth: theme.layout.pageMaxWidth)
        }
        .padding(.horizontal, theme.spacing.sheetMargin)
        .padding(.top, theme.spacing.l)
        .padding(.bottom, theme.spacing.xxl)
        .frame(maxWidth: .infinity)
        .background { HeroBackdrop(color: backdrop) }
        .environment(\.colorScheme, .dark)
        .onChange(of: covers.last ?? nil, initial: true) { _, top in coverTint = CoverTint.backdrop(for: top) }
    }

    private var lines: some View {
        VStack(spacing: theme.spacing.xs) {
            // The session's language first (#102): its flag, read as the language's name.
            HStack(spacing: theme.spacing.xs) {
                if let language = session.language { LanguageFlag(code: language) }
                Text(session.heroLine)
            }
            .font(theme.font.heroLine)
            Text(session.withLine).font(theme.font.heroDetail).opacity(0.8)
        }
        .foregroundStyle(theme.colors.onCover)
        .multilineTextAlignment(.center)
        // One line each; at accessibility sizes they wrap rather than truncate.
        .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("sessionHero")
    }

    private var buttons: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: theme.spacing.l) { continueButton; gameNightButton; endButton }
            VStack(spacing: theme.spacing.m) { continueButton; gameNightButton; endButton }
        }
        .controlSize(.large)
    }

    private var continueButton: some View {
        Button(action: onContinue) {
            Label {
                Text("Continue Session")
            } icon: {
                if isOpening {
                    ProgressView().tint(backdrop)
                } else {
                    Image(systemName: "play.fill")
                }
            }
            .labelStyle(.iconOnly)
            .fontWeight(.semibold)
            .foregroundStyle(backdrop)
            .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.circle)
        .tint(theme.colors.onCover)
        .disabled(isOpening)
        .accessibilityValue(isOpening ? "Opening the rulebooks" : "")
        .accessibilityIdentifier("continueSession")
    }

    private var gameNightButton: some View {
        quietButton("Game Night", symbol: "mic.fill", action: onGameNight)
            .disabled(isOpening)
            .accessibilityIdentifier("continueGameNight")
    }

    private var endButton: some View {
        quietButton("End Session", symbol: "stop.fill", action: onEnd)
            .accessibilityIdentifier("endSession")
    }

    private func quietButton(_ title: LocalizedStringKey, symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Label(title, systemImage: symbol)
                .labelStyle(.iconOnly)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.circle)
        .tint(theme.colors.onCover)
    }
}

/// The hero's backdrop: the tint, lighter at the top, darker at the bottom, and the same colour as the top above it
/// (under the navigation bar and when the page is pulled down).
private struct HeroBackdrop: View {
    var color: Color

    var body: some View {
        let top = color.mix(with: .white, by: 0.12)
        LinearGradient(colors: [top, color.mix(with: .black, by: 0.4)], startPoint: .top, endPoint: .bottom)
            .background(alignment: .top) {
                top.containerRelativeFrame(.vertical)
                    .alignmentGuide(.top) { $0[.bottom] }
            }
    }
}

#Preview("Two add-ons") {
    ScrollView { SessionHero(session: GamePageFixtures.tonight, covers: GamePageFixtures.tonightCovers, isOpening: false,
                             onContinue: {}, onEnd: {}) }
        .themed()
}
#Preview("Base game only, opening") {
    ScrollView { SessionHero(session: GamePageFixtures.baseOnly, covers: GamePageFixtures.baseCovers, isOpening: true,
                             onContinue: {}, onEnd: {}) }
        .themed()
}
#Preview("Six books (+N), grey cover") {
    ScrollView { SessionHero(session: GamePageFixtures.bigSession, covers: GamePageFixtures.pileCovers, isOpening: false,
                             onContinue: {}, onEnd: {}) }
        .themed()
}
#Preview("No covers yet") {
    ScrollView { SessionHero(session: GamePageFixtures.tonight, covers: [nil, nil, nil], isOpening: false,
                             onContinue: {}, onEnd: {}) }
        .themed()
}
#Preview("AX5, dark") {
    ScrollView { SessionHero(session: GamePageFixtures.bigSession, covers: GamePageFixtures.pileCovers, isOpening: false,
                             onContinue: {}, onEnd: {}) }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
#Preview("Landscape", traits: .landscapeLeft) {
    ScrollView { SessionHero(session: GamePageFixtures.tonight, covers: GamePageFixtures.tonightCovers, isOpening: false,
                             onContinue: {}, onEnd: {}) }
        .themed()
}
