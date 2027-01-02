package app.ackshually.viewer.design

import java.time.ZoneOffset
import java.time.ZonedDateTime
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Test

class DaysTest {
    private fun day(month: Int, day: Int, locale: Locale, pattern: String = "d MMMM") =
        written(ZonedDateTime.of(2027, month, day, 12, 0, 0, 0, ZoneOffset.UTC), pattern, locale)

    @Test
    fun `the first of the month is 1er in French`() {
        assertEquals("1er février", day(2, 1, Locale.FRANCE))
        assertEquals("1er janvier 2027", day(1, 1, Locale.FRENCH, "d MMMM yyyy"))
    }

    @Test
    fun `other days and other languages stay as they are`() {
        assertEquals("2 février", day(2, 2, Locale.FRENCH))
        assertEquals("11 février", day(2, 11, Locale.FRENCH))
        assertEquals("1 February", day(2, 1, Locale.UK))
    }
}
