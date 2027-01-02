import SwiftUI

/// The meeple over a rulebook: small, inside the answer's panel, so it never hides the page. At accessibility sizes the
/// words need its room.
struct SmallMeeple: View {
    var mood = Meeple.Mood.calm
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if !typeSize.isAccessibilitySize { Meeple(mood: mood).frame(width: theme.size.smallMeeple) }
    }
}

#Preview { HStack { SmallMeeple(); SmallMeeple(mood: .reading) }.padding().themed() }
