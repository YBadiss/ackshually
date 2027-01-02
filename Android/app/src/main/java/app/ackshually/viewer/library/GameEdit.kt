package app.ackshually.viewer.library

import app.ackshually.viewer.server.json
import java.time.Instant
import java.util.Objects
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

/** A change to a game, as the server takes it: its id and only what changed, so that another device's changes stay. */
class GameEdit(val fields: JsonObject) {
    val id: String = fields.getValue("id").jsonPrimitive.content

    /** [game]: as it was; null when this makes it. */
    fun on(game: Game?): Game? {
        val before = game?.let { json.encodeToJsonElement(it).jsonObject } ?: JsonObject(emptyMap())
        return runCatching { json.decodeFromJsonElement<Game>(JsonObject(before + fields)) }.getOrNull()
    }

    fun then(next: GameEdit) = GameEdit(JsonObject(fields + next.fields))
}

/** Null when nothing changed. */
fun gameEdit(before: Game, after: Game): GameEdit? {
    val was = json.encodeToJsonElement(before).jsonObject
    val changed = json.encodeToJsonElement(after).jsonObject.filter { (name, value) -> !Objects.equals(was[name], value) }
    return if (changed.isEmpty()) null else GameEdit(JsonObject(changed + ("id" to JsonPrimitive(before.id))))
}

/** Books to add to a game. [title]: of a new one; null when it's in My Games. */
data class Adding(val game: String, val title: String?, val books: List<Book>) {
    /** Null when there is nothing to change, or no such game. */
    fun edit(has: Game?, now: Instant): GameEdit? = when {
        has != null -> gameEdit(has, has.copy(books = has.books + books.filter { new -> has.books.none { it.id == new.id } }))
        title != null -> GameEdit(json.encodeToJsonElement(Game(game, title.take(LONGEST), added = now.toString(), lastOpened = now.toString(), books = books)).jsonObject)
        else -> null
    }
}

/** The longest name the server keeps. */
const val LONGEST = 300
