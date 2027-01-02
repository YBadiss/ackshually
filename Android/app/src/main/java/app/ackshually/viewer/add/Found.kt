package app.ackshually.viewer.add

import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.library.BookRole
import app.ackshually.viewer.library.Game
import java.text.Collator
import java.util.UUID
import kotlinx.serialization.Serializable

/** A rulebook the server found. [language]: null when its first pages don't say. [rank]: its place, as they arrive when they're ready. */
@Serializable
data class Found(val id: String, val title: String, val site: String, val pages: Int, val language: String? = null, val rank: Int)

/** "  azul " → "Azul". */
fun gameTitle(typed: String): String = typed.trim().replace(Regex("\\s+"), " ").replaceFirstChar { it.titlecase() }

/** In the game it was looked for from, in one of that name, or in a new one. */
fun adding(book: Found, typed: String, games: List<Game>, from: String?, newID: () -> String = { UUID.randomUUID().toString() }): Adding {
    val title = gameTitle(typed)
    val has = games.find { it.id == from } ?: games.find { isSameName(it.title, title) }
    val role = if (has == null) BookRole.Core else BookRole.AddOn
    return Adding(has?.id ?: newID(), if (has == null) title else null, listOf(Book(book.id, book.title, role, language = book.language)))
}

/** Without case, accents or punctuation: "Ticket to ride!" is "Ticket to Ride". */
private fun isSameName(a: String, b: String): Boolean {
    val collator = Collator.getInstance().apply { strength = Collator.PRIMARY }
    return collator.compare(a.bare(), b.bare()) == 0
}

private fun String.bare() = replace(Regex("[\\p{Punct}\\s’]+"), " ").trim()
