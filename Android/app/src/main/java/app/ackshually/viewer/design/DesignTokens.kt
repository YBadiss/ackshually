package app.ackshually.viewer.design

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** Generated from design/tokens.json by design/generate.mjs. Don't edit. Views read them through [Theme]. */
@Immutable
class DesignColors(
    val tint: Color,
    val navigationBar: Color,
    val chromeSeparator: Color,
    val canvas: Color,
    val sheet: Color,
    val glassScrim: Color,
    val groupedBackground: Color,
    val card: Color,
    val fieldFill: Color,
    val warning: Color,
    val spotlightDim: Color,
    val highlightOutline: Color,
    val heroFallback: Color,
    val label: Color,
    val secondaryLabel: Color,
    val separator: Color,
    val stated: Color,
    val inferred: Color,
    val destructive: Color,
    val onTint: Color,
) {
    companion object {
        val light = DesignColors(
            tint = Color(0xFFA2412B),
            navigationBar = Color(0xFFE2D3BD),
            chromeSeparator = Color(0xFFC9B79E),
            canvas = Color(0xFFF3ECE1),
            sheet = Color(0xFFF6EFE4),
            glassScrim = Color(0xF0F6EFE4),
            groupedBackground = Color(0xFFF3ECE1),
            card = Color(0xFFFFFDF9),
            fieldFill = Color(0xFFEDE3D4),
            warning = Color(0xFFA2412B),
            spotlightDim = Color(0x571A1410),
            highlightOutline = Color(0xFFA2412B),
            heroFallback = Color(0xFF8E3825),
            label = Color(0xFF1F1A16),
            secondaryLabel = Color(0xFF6D6258),
            separator = Color(0x1F1F1A16),
            stated = Color(0xFF2C7A43),
            inferred = Color(0xFFA05F0C),
            destructive = Color(0xFFB3261E),
            onTint = Color(0xFFFFFFFF),
        )
        val dark = DesignColors(
            tint = Color(0xFFE2775C),
            navigationBar = Color(0xFF0E0C0A),
            chromeSeparator = Color(0xFF3A332C),
            canvas = Color(0xFF1C1916),
            sheet = Color(0xFF221E1A),
            glassScrim = Color(0xF0221E1A),
            groupedBackground = Color(0xFF14110F),
            card = Color(0xFF2F2A25),
            fieldFill = Color(0xFF3A342D),
            warning = Color(0xFFE2775C),
            spotlightDim = Color(0x57000000),
            highlightOutline = Color(0xFFE2775C),
            heroFallback = Color(0xFF8E3825),
            label = Color(0xFFF3EDE6),
            secondaryLabel = Color(0xFFA99D91),
            separator = Color(0x1FFFFFFF),
            stated = Color(0xFF5FC47D),
            inferred = Color(0xFFF0B63F),
            destructive = Color(0xFFFF8A80),
            onTint = Color(0xFF1C1210),
        )
    }
}

object DesignTokens {
    object Radius {
        val card = 18.dp
        val field = 20.dp
        val group = 22.dp
        val cover = 4.dp
        val largeCover = 6.dp
        val note = 16.dp
    }

    object Spacing {
        val xxs = 2.dp
        val xs = 4.dp
        val s = 6.dp
        val m = 8.dp
        val l = 12.dp
        val xl = 16.dp
        val xxl = 24.dp
        val sheetMargin = 20.dp
        val sheetTop = 28.dp
    }

    /** In PDF points, shares and seconds. */
    object Evidence {
        const val wordOutline = 1.6f
        const val figureOutline = 2.4f
        const val highlightPadding = 2.5f
        const val maxEvidenceZoom = 3.2f
        const val pdfMoveDuration = 0.35f
        const val cardPeekFraction = 0.08f
    }
}
