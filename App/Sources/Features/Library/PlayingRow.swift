import SwiftUI

/// An ongoing session in My Games' Playing section (S1): the game's cover and name, and the session ("Tonight ·
/// Riverfolk · 6 questions"). A tap resumes it in the viewer. VoiceOver reads it as one element.
struct PlayingRow: View {
    var title: String
    var detail: String
    var cover: UIImage?
    var action: () -> Void
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Cover beside the text; above it at accessibility sizes (like `GameRow`, #27).
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: theme.spacing.l) {
                layout {
                    GameCover(image: cover)
                    VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                        Text(title)
                            .font(theme.font.gameTitle)
                            .foregroundStyle(theme.colors.label)
                        Text(detail)
                            .font(theme.font.gameDetail)
                            .foregroundStyle(theme.colors.secondaryLabel)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.forward")
                    .font(theme.font.footnote.weight(.semibold))
                    .foregroundStyle(theme.colors.tertiaryLabel)
                    .accessibilityHidden(true)
            }
            .padding(.vertical, theme.spacing.xs)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityHint("Resumes this session")
    }
}

#Preview("States") {
    List {
        PlayingRow(title: "Power Plant Rush", detail: "Tonight · Solar Expansion · 6 questions", cover: LibraryFixtures.cover) {}
        PlayingRow(title: "Woodland Court", detail: "Yesterday · No questions yet", cover: nil) {}
    }
    .themed()
}
#Preview("AX5, dark") {
    List { PlayingRow(title: "Power Plant Rush", detail: "Tonight · Solar Expansion · 6 questions", cover: LibraryFixtures.cover) {} }
        .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
