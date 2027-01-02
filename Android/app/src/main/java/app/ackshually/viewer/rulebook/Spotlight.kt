package app.ackshually.viewer.rulebook

import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import app.ackshually.viewer.design.DesignTokens
import app.ackshually.viewer.server.PageRect

/** The quoted lines outlined, and the rest of the page dimmed. [pointSize]: one PDF point on screen, in pixels. */
fun DrawScope.spotlight(rects: List<PageRect>, page: Rect, pointSize: Float, dim: Color, outline: Color) {
    if (rects.isEmpty()) return
    val padding = DesignTokens.Evidence.highlightPadding * pointSize
    val corner = CornerRadius(padding)
    val lines = rects.fold(Path()) { all, r ->
        val line = Path().apply { addRoundRect(RoundRect(r.on(page).inflate(padding), corner)) }
        Path.combine(PathOperation.Union, all, line)
    }
    val rest = Path.combine(PathOperation.Difference, Path().apply { addRect(page) }, lines)
    drawPath(rest, dim)
    drawPath(lines, outline, style = Stroke(DesignTokens.Evidence.wordOutline * pointSize))
}

private fun PageRect.on(page: Rect) =
    Rect(page.left + x * page.width, page.top + y * page.height, page.left + right * page.width, page.top + bottom * page.height)
