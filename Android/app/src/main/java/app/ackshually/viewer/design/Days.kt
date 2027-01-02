package app.ackshually.viewer.design

import android.text.format.DateFormat
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/** "28 December", or "28 Dec" when [isShort], in the order the language has them. */
fun dayAndMonth(t: Instant, locale: Locale, isShort: Boolean = false): String =
    written(t.atZone(ZoneId.systemDefault()), DateFormat.getBestDateTimePattern(locale, if (isShort) "dMMM" else "dMMMM"), locale)

/** French says "1er février", then "2 février". */
fun written(t: ZonedDateTime, pattern: String, locale: Locale): String {
    val text = DateTimeFormatter.ofPattern(pattern, locale).format(t)
    return if (locale.language == "fr" && t.dayOfMonth == 1) text.replaceFirst(Regex("\\b1\\b"), "1er") else text
}
