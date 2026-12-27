import SwiftUI

/// Generated from design/tokens.json by design/generate.mjs. Don't edit.
/// The values shared with the web; views read them through `Theme`.
enum DesignTokens {
    enum Colors {
        static let tint = Color(light: 0xA2412B, dark: 0xE2775C)
        static let navigationBar = Color(light: 0xE2D3BD, dark: 0x0E0C0A)
        static let chromeSeparator = Color(light: 0xC9B79E, dark: 0x3A332C)
        static let canvas = Color(light: 0xF3ECE1, dark: 0x1C1916)
        static let sheet = Color(light: 0xF6EFE4, dark: 0x221E1A)
        static let glassScrim = Color(light: 0xF6EFE4, dark: 0x221E1A, alpha: 0.94)
        static let groupedBackground = Color(light: 0xF3ECE1, dark: 0x14110F)
        static let card = Color(light: 0xFFFDF9, dark: 0x2F2A25)
        static let fieldFill = Color(light: 0xEDE3D4, dark: 0x3A342D)
        static let warning = Color(light: 0xA2412B, dark: 0xE2775C)
        static let spotlightDim = Color(light: 0x1A1410, dark: 0x000000, alpha: 0.34)
        static let highlightOutline = Color(light: 0xA2412B, dark: 0xE2775C)
        static let heroFallback = Color(light: 0x8E3825, dark: 0x8E3825)
        static let untickedFill = Color(light: 0xFFFFFF, dark: 0xFFFFFF, alpha: 0.92)
        static let untickedOutline = Color(light: 0x000000, dark: 0x000000, alpha: 0.45)
        static let coverShadow = Color(light: 0x000000, dark: 0x000000, alpha: 0.35)
        static let coverTag = Color(light: 0x000000, dark: 0x000000, alpha: 0.6)
    }

    enum Radius {
        static let card: CGFloat = 18
        static let field: CGFloat = 20
        static let group: CGFloat = 22
        static let cover: CGFloat = 4
        static let largeCover: CGFloat = 6
        static let note: CGFloat = 16
    }

    enum Spacing {
        static let xxs: CGFloat = 2
        static let xs: CGFloat = 4
        static let s: CGFloat = 6
        static let m: CGFloat = 8
        static let l: CGFloat = 12
        static let xl: CGFloat = 16
        static let xxl: CGFloat = 24
        static let sheetMargin: CGFloat = 20
        static let sheetTop: CGFloat = 28
    }

    enum Evidence {
        static let wordOutline: CGFloat = 1.6
        static let figureOutline: CGFloat = 2.4
        static let highlightPadding: CGFloat = 2.5
        static let maxEvidenceZoom: CGFloat = 3.2
        static let pdfMoveDuration: TimeInterval = 0.35
        static let cardPeekFraction: CGFloat = 0.08
    }
}
