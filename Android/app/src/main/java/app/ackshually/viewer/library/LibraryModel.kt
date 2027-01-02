package app.ackshually.viewer.library

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.json
import java.io.IOException
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.decodeFromJsonElement

/** The account's games, kept up to date with what changed on the server. */
class LibraryModel(private val server: Server) {
    var library by mutableStateOf(Library())
        private set
    /** The games are here, maybe none. */
    var isLoaded by mutableStateOf(false)
        private set

    var problem by mutableStateOf<Words?>(null)
        private set

    /** One at a time: two at once would add the same changes in another order. */
    private val pulling = Mutex()

    /** What changed since the last time. Without a connection, [problem] says so and the games stay as they were. */
    suspend fun refresh() = pulling.withLock {
        problem = try {
            pull()
            isLoaded = true
            null
        } catch (_: IOException) {
            words(R.string.couldnt_load_your_games_check_your_connection_and_try_again)
        } catch (_: ServerError) {
            words(R.string.something_went_wrong_on_the_server_try_again_in_a_moment)
        }
    }

    /** A page can hold a question before its conversation: shown once all of it is here. */
    private suspend fun pull() {
        val pages = mutableListOf<Changes>()
        do {
            pages += json.decodeFromJsonElement<Changes>(server.get("/v1/library/changes?since=${pages.lastOrNull()?.revision ?: library.revision}"))
        } while (pages.last().more)
        library = pages.fold(library, Library::plus)
    }

    fun add(turn: Turn, conversation: Conversation) {
        library = library.withAnswer(turn, conversation)
    }

    /** Someone else may sign in next. */
    fun clear() {
        library = Library()
        isLoaded = false
        problem = null
    }
}
