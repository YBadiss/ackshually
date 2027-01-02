package app.ackshually.viewer.rulebook

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import app.ackshually.viewer.server.PageRect
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PageLayoutTest {
    private val layout = PageLayout(List(10) { PageSize(600f, 800f) }, Size(1080f, 2000f), covered = 800f, gap = 20f)
    private val line = PageRect(0.3f, 0.5f, 0.2f, 0.02f)

    @Test fun `a quote is in the middle of what isn't covered`() {
        val camera = layout.onQuote(4, listOf(line))
        val page = layout.frame(4, camera)
        assertEquals(600f, page.top + page.height * 0.51f, 1f)
        assertEquals(540f, page.left + page.width * 0.4f, 1f)
        assertTrue(camera.zoom in 1f..3.2f)
    }

    @Test fun `a quote that wasn't found shows its page`() = assertEquals(0f, layout.frame(4, layout.onQuote(4, emptyList())).top, 0.5f)

    @Test fun `a pinch keeps what is between the fingers`() {
        val center = Offset(300f, 700f)
        val before = Camera(1f, Offset(0f, 3000f))
        val after = layout.moved(before, center, Offset.Zero, 2f)
        fun under(c: Camera) = (c.at + center) / c.zoom
        assertEquals(under(before).x, under(after).x, 0.5f)
        assertEquals(under(before).y, under(after).y, 0.5f)
    }

    @Test fun `the pages can't be lost`() {
        assertEquals(Camera(), layout.moved(Camera(), Offset.Zero, Offset(500f, 500f), 0.2f))
        val end = layout.moved(Camera(), Offset.Zero, Offset(0f, -1e6f), 1f)
        assertEquals("the last page ends above the sheet", 1200f, layout.frame(10, end).bottom, 1f)
        assertEquals(10, layout.visiblePages(end).last)
    }

    @Test fun `pages count through the books`() {
        val shelf = Shelf(listOf(OpenBook("a", "Law", List(3) { PageSize(1f, 1f) }), OpenBook("b", "Riverfolk", List(2) { PageSize(1f, 1f) })))
        assertEquals(PageLabel("Riverfolk", 2), shelf.label(5))
        assertEquals(4, shelf.firstPage(shelf.books[1]))
        assertEquals(null, shelf.locate(6))
    }
}
