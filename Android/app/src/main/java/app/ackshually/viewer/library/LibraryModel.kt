package app.ackshually.viewer.library

import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.SignedOut
import app.ackshually.viewer.server.json
import java.io.IOException
import java.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement

/**
 * The account's games. The app works from the phone's own copy, with or without a connection, and keeps it up to date with
 * the server when it can. A change made here stays until the server has it.
 */
class LibraryModel(private val server: Server, private val store: LibraryStore? = null) {
    /** As the server last said. */
    private var known by mutableStateOf(Library())

    /** Changes made here that it doesn't have yet. */
    private var unsaved by mutableStateOf<List<GameEdit>>(emptyList())

    /** Where the quotes of an answer are, by its question: found once by the server. */
    private var quotes = emptyMap<String, List<Quote>>()
    private var account: String? = null

    private class Kept(val account: String, val library: KeptLibrary)

    /** What the phone should have. Null while nobody is signed in. */
    private val latest = MutableStateFlow<Kept?>(null)
    private val writing = Mutex()

    val library: Library by derivedStateOf { unsaved.fold(known, Library::with) }

    /** The games are here, maybe none. */
    var isLoaded by mutableStateOf(false)
        private set

    var problem by mutableStateOf<Words?>(null)
        private set

    /** One at a time: two at once would add the same changes in another order. */
    private val talking = Mutex()

    /** Whose games these are: those the phone has, at once. */
    suspend fun open(account: String) {
        if (this.account == account) return
        close()
        val kept = store?.read(account)
        this.account = account
        if (kept == null) return
        known = Library() + kept.known
        unsaved = kept.unsaved.map(::GameEdit)
        quotes = kept.quotes
        isLoaded = true
    }

    /** Writes each change on the phone, for as long as it's asked to. */
    suspend fun keep() {
        latest.collect { kept ->
            if (kept != null) writing.withLock { if (latest.value === kept) store?.write(kept.account, kept.library) }
        }
    }

    private fun changed() {
        latest.value = account?.let { Kept(it, KeptLibrary(known.all, unsaved.map { edit -> edit.fields }, quotes)) }
    }

    /** Everything done here is in the account. */
    val isSaved: Boolean get() = unsaved.isEmpty()

    /** Everything here is in the account, and everything it has was asked for. */
    val isUpToDate: Boolean get() = isLoaded && problem == null && unsaved.isEmpty()

    /** What changed since the last time, after saving what changed here. Without a connection, [problem] says so and the games stay as they were. */
    suspend fun refresh() = talking.withLock {
        problem = try {
            push()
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
        val of = account
        val pages = mutableListOf<Changes>()
        do {
            pages += json.decodeFromJsonElement<Changes>(server.get("/v1/library/changes?since=${pages.lastOrNull()?.revision ?: known.revision}"))
        } while (pages.last().more)
        stillFor(of)
        known = pages.fold(known, Library::plus)
        changed()
    }

    fun add(turn: Turn, conversation: Conversation) {
        known = known.withAnswer(turn, conversation)
        changed()
    }

    /** Seen at once; the server has it after [save]. */
    fun edit(id: String, change: (Game) -> Game) {
        val game = library.anyGame(id) ?: return
        gameEdit(game, change(game))?.let { unsaved += it }
        changed()
    }

    fun quotes(turn: String): List<Quote>? = quotes[turn]

    fun keepQuotes(turn: String, of: List<Quote>) {
        quotes += turn to of
        changed()
    }

    /** Sends what changed here. Without a connection it waits for the next time. False: some of it couldn't be sent. */
    suspend fun save(): Boolean = talking.withLock {
        try {
            push()
        } catch (_: IOException) {
        } catch (_: ServerError) {
        }
        unsaved.isEmpty()
    }

    /** New books, in new games or in those they have. All of it is saved, or nothing: false. */
    suspend fun add(games: List<Adding>, now: Instant = Instant.now()): Boolean = talking.withLock {
        val edits = games.mapNotNull { it.edit(library.game(it.game), now) }
        if (edits.size < games.count { library.game(it.game) == null }) return false
        unsaved += edits
        try {
            push().none { id -> edits.any { it.id == id } }
        } catch (_: IOException) {
            false
        } catch (_: ServerError) {
            false
        }.also {
            unsaved = unsaved.filter { it !in edits }
            changed()
        }
    }

    /** The games the server refused to change. */
    private suspend fun push(): Set<String> {
        val of = account
        val refused = mutableSetOf<String>()
        while (unsaved.isNotEmpty()) {
            val sent = unsaved.take(MOST)
            val games = sent.groupBy { it.id }.map { (_, edits) -> edits.reduce(GameEdit::then) }
            val answer = try {
                json.decodeFromJsonElement<Saved>(server.post("/v1/library/changes", buildJsonObject { put("games", JsonArray(games.map { it.fields })) }))
            } catch (e: ServerError) {
                // It won't like them better the next time.
                if (e.status in WRONG) {
                    unsaved = unsaved.filter { it !in sent }
                    changed()
                }
                throw e
            }
            stillFor(of)
            val no = answer.rejected.map { it.id }.toSet()
            refused += no
            known = games.filter { it.id !in no }.fold(known, Library::with)
            unsaved = unsaved.filter { it !in sent }
            changed()
        }
        return refused
    }

    /** Someone may have signed out while the server answered. */
    private fun stillFor(account: String?) {
        if (account != this.account) throw SignedOut()
    }

    /** The games [of] this account leave the phone. */
    suspend fun forget(of: String? = account) {
        close()
        if (of != null) writing.withLock { store?.delete(of) }
    }

    /** Nobody sees them any more. They stay on the phone for when the same person signs in again. */
    fun close() {
        account = null
        latest.value = null
        quotes = emptyMap()
        known = Library()
        unsaved = emptyList()
        isLoaded = false
        problem = null
    }

    @Serializable
    private data class Saved(val rejected: List<Rejected> = emptyList())

    @Serializable
    private data class Rejected(val id: String)

    private companion object {
        /** The server takes up to 500 at once. */
        const val MOST = 200
        val WRONG = setOf(400, 413, 422)
    }
}
