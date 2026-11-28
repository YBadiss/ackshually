import SwiftUI

/// Liquid Glass for controls floating over the PDF (ask field, waiting bar, note, undo bar) that keeps their text
/// legible over a busy page (#48). Plain `.regular` glass with a scrim of the sheet colour under the content, so the
/// glass keeps its edge and depth but the rulebook's text behind it doesn't read through the placeholder and icons
/// (Safari's address bar, Maps' search field). Reduce Transparency or Increase Contrast: an opaque fill with a
/// hairline. Never interactive glass: these are containers (a text field, a status), and interactive glass lit a
/// touch highlight, the "lighter oval", across the whole ask field while dictating.
struct LegibleGlass: ViewModifier {
    enum Kind: Equatable {
        case glass
        /// Reduce Transparency or Increase Contrast: an opaque fill.
        case opaque

        init(reduceTransparency: Bool, increasedContrast: Bool) {
            self = reduceTransparency || increasedContrast ? .opaque : .glass
        }
    }

    var shape: AnyShape
    @Environment(\.theme) private var theme
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.displayScale) private var displayScale

    private var kind: Kind { Kind(reduceTransparency: reduceTransparency, increasedContrast: contrast == .increased) }

    func body(content: Content) -> some View {
        switch kind {
        case .glass:
            content
                .background(theme.colors.glassScrim, in: shape)
                .glassEffect(.regular, in: shape)
        case .opaque:
            content
                .background(theme.colors.sheet, in: shape)
                .overlay { shape.stroke(theme.colors.separator, lineWidth: 1) }
        }
    }
}

extension View {
    /// Legible Liquid Glass for a control over the PDF (see `LegibleGlass`).
    func legibleGlass(in shape: some Shape) -> some View { modifier(LegibleGlass(shape: AnyShape(shape))) }
}
