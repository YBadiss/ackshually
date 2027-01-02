package app.ackshually.viewer.talk

import app.ackshually.viewer.ask.references
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlin.io.encoding.Base64
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** A question asked out loud, written down by the server, which keeps nothing. */
class Hearing(private val server: Server, private val title: () -> String, private val books: () -> List<Book>, private val language: String) {
    /** The game's own words, so "Eyrie" isn't heard as "area". */
    private var terms = emptyList<String>()
    private var termsOf = emptyList<Book>()

    /** Without them it still hears. */
    suspend fun learnWords() {
        val books = books()
        if (terms.isNotEmpty() && termsOf == books) return
        termsOf = books
        terms = try {
            server.post("/v1/rulebooks/glossary", buildJsonObject { put("books", references(books)); put("gameTitle", title()) })["terms"]?.jsonArray?.map { it.jsonPrimitive.content }.orEmpty()
        } catch (_: IOException) {
            emptyList()
        } catch (_: ServerError) {
            emptyList()
        }
    }

    /** Empty when nobody spoke. */
    suspend fun write(r: Recording): String = server.post(
        "/v1/hearing",
        buildJsonObject {
            put("audio", Base64.encode(r.sound))
            put("type", r.type)
            put("language", language)
            put("words", JsonArray((listOf(title()) + terms).map(::JsonPrimitive)))
        },
    )["text"]?.jsonPrimitive?.content.orEmpty().trim()
}
