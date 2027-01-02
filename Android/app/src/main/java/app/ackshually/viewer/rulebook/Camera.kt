package app.ackshually.viewer.rulebook

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import app.ackshually.viewer.design.DesignTokens
import app.ackshually.viewer.server.PageRect

/** What part of the pages is on screen. [at] is the top left corner, in pixels at this [zoom]. At zoom 1 a page is as wide as the screen. */
data class Camera(val zoom: Float = 1f, val at: Offset = Offset.Zero)

/** Where the pages are, and where the camera may go. Numbers only: `RulebookView` draws. */
data class PageLayout(
    val pages: List<PageSize>,
    val screen: Size,
    /** Hidden at the bottom, by the answer and the text bar. */
    val covered: Float,
    val gap: Float,
) {
    /** The top of each page at zoom 1; the last is the end. */
    private val tops: List<Float> = pages.runningFold(0f) { y, p -> y + p.ratio * screen.width + gap }

    private val visibleHeight get() = (screen.height - covered).coerceAtLeast(1f)

    /** On screen. [page] counts from 1. */
    fun frame(page: Int, camera: Camera): Rect {
        val top = tops[page - 1] * camera.zoom - camera.at.y
        val width = screen.width * camera.zoom
        return Rect(Offset(-camera.at.x, top), Size(width, width * pages[page - 1].ratio))
    }

    fun visiblePages(camera: Camera): IntRange {
        if (pages.isEmpty()) return IntRange.EMPTY
        return pageAt(camera.at.y / camera.zoom)..pageAt((camera.at.y + screen.height) / camera.zoom)
    }

    /** The one in the middle of what isn't covered. */
    fun middlePage(camera: Camera): Int = pageAt((camera.at.y + visibleHeight / 2) / camera.zoom)

    private fun pageAt(y: Float): Int = tops.binarySearch(y).let { if (it >= 0) it + 1 else -it - 1 }.coerceIn(1, pages.size)

    /** Kept on the pages; the end of the last one can be brought above what covers it. */
    fun bounded(camera: Camera): Camera {
        val zoom = camera.zoom.coerceIn(1f, MAX_ZOOM)
        val right = screen.width * (zoom - 1)
        val bottom = ((tops.last() - gap) * zoom - visibleHeight).coerceAtLeast(0f)
        return Camera(zoom, Offset(camera.at.x.coerceIn(0f, right), camera.at.y.coerceIn(0f, bottom)))
    }

    /** Fingers moved by [pan] and spread by [factor], around [center]. */
    fun moved(camera: Camera, center: Offset, pan: Offset, factor: Float): Camera {
        val zoom = (camera.zoom * factor).coerceIn(1f, MAX_ZOOM)
        return bounded(Camera(zoom, (camera.at + center) * (zoom / camera.zoom) - center - pan))
    }

    /** The cited lines with some context, in the middle of what isn't covered. No lines: the page at full width. */
    fun onQuote(page: Int, rects: List<PageRect>): Camera {
        if (rects.isEmpty()) return onPage(page)
        val lines = rects.around()
        val width = lines.w + 2 * maxOf(0.04f, lines.w * 0.12f)
        val height = lines.h + 2 * maxOf(0.045f, lines.h * 0.6f)
        val zoom = minOf(1 / width, visibleHeight / (height * pages[page - 1].ratio * screen.width)).coerceIn(1f, DesignTokens.Evidence.maxEvidenceZoom)
        return centered(page, lines, zoom)
    }

    /** At full width, with the quote still in the middle. */
    fun onPage(page: Int, rects: List<PageRect> = emptyList()): Camera =
        if (rects.isEmpty()) bounded(Camera(1f, Offset(0f, tops[page - 1]))) else centered(page, rects.around().copy(x = 0f, w = 1f), 1f)

    private fun centered(page: Int, lines: PageRect, zoom: Float): Camera {
        val width = screen.width * zoom
        val x = (lines.x + lines.w / 2) * width - screen.width / 2
        val y = tops[page - 1] * zoom + (lines.y + lines.h / 2) * width * pages[page - 1].ratio - visibleHeight / 2
        return bounded(Camera(zoom, Offset(x, y)))
    }

    private companion object {
        const val MAX_ZOOM = 6f
    }
}

/** The smallest rectangle with all of them in it. */
private fun List<PageRect>.around(): PageRect {
    val x = minOf { it.x }
    val y = minOf { it.y }
    return PageRect(x, y, maxOf { it.right } - x, maxOf { it.bottom } - y)
}
