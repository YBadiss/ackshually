package app.ackshually.viewer.add

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.json
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** Add a Game (S14): a name, the rulebooks found for it, the first page of one, Add. */
class AddGameModel(
    private val server: Server,
    private val library: LibraryModel,
    /** The app's: rulebooks in it come first. */
    private val reader: String,
    private val scope: CoroutineScope,
    /** The game whose settings it was opened from. */
    val from: String? = null,
    private val onAdded: (Adding) -> Unit,
) {
    enum class Search { NotYet, Running, Done }

    var name by mutableStateOf(from?.let { library.library.game(it)?.title }.orEmpty())
    var search by mutableStateOf(Search.NotYet)
        private set

    /** The best first, whichever arrived first. */
    var found by mutableStateOf<List<Found>>(emptyList())
        private set

    /** Its first page is on screen. */
    var chosen by mutableStateOf<Found?>(null)
        private set
    var isAdding by mutableStateOf(false)
        private set
    var problem by mutableStateOf<Words?>(null)
        private set

    private var searched = ""
    private var work: Job? = null

    val canSearch get() = !isAdding && name.isNotBlank()

    /** A search still running is dropped. */
    fun start() {
        if (!canSearch) return
        work?.cancel()
        searched = gameTitle(name).take(LONGEST_NAME)
        search = Search.Running
        found = emptyList()
        chosen = null
        problem = null
        work = scope.launch {
            val why = look()
            search = Search.Done
            problem = why
        }
    }

    private suspend fun look(): Words? {
        var isWhole = false
        try {
            server.lines("/v1/rulebooks/find", buildJsonObject { put("game", searched); put("language", reader) }).collect { line ->
                when (line["type"]?.jsonPrimitive?.contentOrNull) {
                    "found" -> found = (found + json.decodeFromJsonElement<Found>(line)).sortedBy { it.rank }
                    "done" -> isWhole = true
                }
            }
        } catch (_: IOException) {
        } catch (e: ServerError) {
            if (e.code == "daily_limit") return words(R.string.no_more_searches_today_back_tomorrow)
        }
        return if (isWhole) null else words(R.string.the_search_failed_try_again)
    }

    fun choose(book: Found?) {
        if (isAdding) return
        chosen = book
        problem = null
    }

    /** The server keeps it, then it goes in the library. */
    fun add() {
        val book = chosen ?: return
        if (isAdding) return
        // The results still coming aren't needed.
        work?.cancel()
        search = Search.Done
        isAdding = true
        problem = null
        work = scope.launch {
            val isGone = try {
                val language = server.post("/v1/rulebooks/found/${book.id}")["language"]?.jsonPrimitive?.contentOrNull ?: book.language
                val adding = adding(book.copy(language = language), searched, library.library.games, from)
                if (library.add(listOf(adding))) return@launch onAdded(adding)
                false
            } catch (_: IOException) {
                false
            } catch (e: ServerError) {
                e.status == 404
            }
            isAdding = false
            // The server keeps what it found for a while only.
            if (isGone) start() else problem = words(R.string.the_rulebook_wasnt_added_check_your_connection_and_try_again)
        }
    }

    fun scannerFailed() {
        problem = words(R.string.the_scanner_didnt_open_check_your_connection_or_choose_a_pdf)
    }

    fun cancel() {
        work?.cancel()
    }

    private companion object {
        /** The server's limit. */
        const val LONGEST_NAME = 100
    }
}
