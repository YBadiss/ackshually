package app.ackshually.viewer.photo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PhotoFilesTest {
    @Test fun `a photo is sent no larger than the model sees it`() {
        assertEquals("small enough", 1f, PhotoFiles.scaleOf(1600, 1200))
        assertEquals("a long one", 2576f / 8000, PhotoFiles.scaleOf(8000, 1000))
        val scale = PhotoFiles.scaleOf(4000, 4000)
        assertTrue(4000 * scale * 4000 * scale <= 3_600_001f)
    }
}
