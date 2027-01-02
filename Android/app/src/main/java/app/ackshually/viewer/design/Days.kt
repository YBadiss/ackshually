package app.ackshually.viewer.design

import android.text.format.DateFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** "28 December", or "28 Dec" when [isShort], in the order the language has them. */
fun dayAndMonth(t: Instant, locale: Locale, isShort: Boolean = false): String =
    DateTimeFormatter.ofPattern(DateFormat.getBestDateTimePattern(locale, if (isShort) "dMMM" else "dMMMM"), locale).format(t.atZone(ZoneId.systemDefault()))
