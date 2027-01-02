package app.ackshually.viewer.questions

import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.support.library
import app.ackshually.viewer.support.turn
import java.time.ZonedDateTime
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Test

class PastQuestionsTest {
    private val now = ZonedDateTime.parse("2027-01-02T20:00:00Z[UTC]")
    private fun day(t: String, locale: Locale = Locale.ENGLISH) = dayOf(ZonedDateTime.parse("$t[UTC]"), now, locale)

    @Test fun `days are said the way people say them`() {
        assertEquals(words(R.string.tonight), day("2027-01-02T18:00:00Z"))
        assertEquals(words(R.string.today), day("2027-01-02T11:00:00Z"))
        assertEquals(words(R.string.yesterday), day("2027-01-01T23:00:00Z"))
        assertEquals(Words.Exactly("Mercredi"), day("2026-12-30T12:00:00Z", Locale.FRENCH))
        assertEquals(Words.Exactly("1 Dec 2026"), day("2026-12-01T12:00:00Z"))
    }

    @Test fun `a game's questions are together by day, newest first`() {
        val turns = library(turn("a", "2027-01-01T10:00:00Z"), turn("b", "2027-01-02T18:00:00Z", "s2"), turn("c", "2027-01-02T19:00:00Z"), turn("gone", "2027-01-02T19:30:00Z", deleted = true)).questions("root")
        val days = byDay(turns, now, Locale.ENGLISH)
        assertEquals(listOf(listOf("c", "b"), listOf("a")), days.map { d -> d.questions.map { it.id } })
        assertEquals(PastQuestion("c", "Yes, twice.", "You want to move twice."), days.first().questions.first())
    }
}
