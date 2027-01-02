package app.ackshually.viewer.talk

import androidx.compose.ui.graphics.Color
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CoverTintTest {
    @Test fun `a pale blue cover gives a deep blue`() {
        val blue = backdropOf(Color(0.6f, 0.7f, 0.9f))!!
        assertEquals(0.55f, blue.blue, 0.01f)
        assertEquals(0.55f * 0.55f, blue.red, 0.01f)
    }

    @Test fun `grey, white and black covers have no colour to take`() {
        for (shade in listOf(0f, 0.5f, 1f)) assertNull(backdropOf(Color(shade, shade, shade)))
    }
}
