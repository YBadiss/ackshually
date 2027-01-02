package app.ackshually.viewer.questions

import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Turn
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

/** One of Your Questions. */
data class PastQuestion(val id: String, val verdict: String, val question: String)

/** The questions of a day, newest first. */
data class DayOfQuestions(val day: Words, val questions: List<PastQuestion>)

/** [turns]: newest first. */
fun byDay(turns: List<Turn>, now: ZonedDateTime, locale: Locale): List<DayOfQuestions> =
    turns.groupBy { dayOf(Instant.parse(it.asked).atZone(now.zone), now, locale) }.map { (day, asked) ->
        DayOfQuestions(day, asked.map { PastQuestion(it.id, it.saved.verdict, it.saved.restated.ifBlank { it.question }) })
    }

fun byDay(turns: List<Turn>) = byDay(turns, ZonedDateTime.now(ZoneId.systemDefault()), Locale.getDefault())

/** "Tonight", "Yesterday", "Saturday", "14 Nov". */
fun dayOf(t: ZonedDateTime, now: ZonedDateTime, locale: Locale): Words {
    val ago = ChronoUnit.DAYS.between(t.toLocalDate(), now.toLocalDate())
    return when {
        ago <= 0 -> words(if (t.hour >= EVENING) R.string.tonight else R.string.today)
        ago == 1L -> words(R.string.yesterday)
        ago < 7 -> said(t, "EEEE", locale)
        t.year == now.year -> said(t, "d MMM", locale)
        else -> said(t, "d MMM yyyy", locale)
    }
}

/** French days are written small; a heading starts with a capital. */
private fun said(t: ZonedDateTime, pattern: String, locale: Locale) =
    Words.Exactly(DateTimeFormatter.ofPattern(pattern, locale).format(t).replaceFirstChar { it.titlecase(locale) })

private const val EVENING = 17
