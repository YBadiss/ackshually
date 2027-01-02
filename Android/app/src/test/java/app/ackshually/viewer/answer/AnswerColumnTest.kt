package app.ackshually.viewer.answer

import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AnswerColumnTest {
    @Test fun `beside the page on a tablet and on a phone on its side`() {
        assertFalse("a phone", hasColumn(411.dp, 850.dp))
        assertTrue("on its side", hasColumn(850.dp, 340.dp))
        assertFalse("a small one on its side", hasColumn(600.dp, 320.dp))
        assertTrue("a tablet", hasColumn(800.dp, 1200.dp))
        assertFalse("half of its screen", hasColumn(500.dp, 1200.dp))
    }

    @Test fun `neither too narrow to read nor wider than the page`() {
        assertEquals(320.dp, columnWidth(700.dp))
        assertEquals(380.dp, columnWidth(1000.dp))
        assertEquals(460.dp, columnWidth(1600.dp))
    }
}
