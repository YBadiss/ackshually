package app.ackshually.viewer.library

import android.icu.util.ULocale
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import java.util.Locale

/** What a book's language can be set to, its own included. */
fun languageChoices(own: String?): List<String> = (listOfNotNull(own) + LANGUAGES).distinct().sortedBy { LANGUAGES.indexOf(it) }

private val LANGUAGES = listOf("en", "fr", "de", "es", "it", "nl", "pt", "pl", MULTI)

/** "🇫🇷 French". */
@Composable
fun languageLabel(code: String?): String = when (code) {
    null -> stringResource(R.string.language_unknown)
    MULTI -> "🌐 ${stringResource(R.string.several_languages)}"
    else -> {
        val reader = LocalConfiguration.current.locales[0]
        "${flag(code)} ${Locale.forLanguageTag(code).getDisplayLanguage(reader).replaceFirstChar { it.titlecase(reader) }}"
    }
}

/** Of the country most of its readers are in. */
private fun flag(code: String): String {
    val country = ULocale.addLikelySubtags(ULocale(code)).country
    if (country.length != 2) return ""
    return country.map { String(Character.toChars(0x1F1E6 + (it - 'A'))) }.joinToString("")
}
