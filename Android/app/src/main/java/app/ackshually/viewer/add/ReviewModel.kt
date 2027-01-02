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
import java.io.File
import java.io.IOException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray

/**
 * The PDFs someone brings (S14): each goes to the server at once, the server says which game it's for, and nothing is saved
 * until Add.
 */
class ReviewModel(
    private val server: Server,
    private val library: LibraryModel,
    private val scope: CoroutineScope,
    private val onAdded: (List<Adding>) -> Unit,
    /** Nothing is being added any more: the copies can go. */
    private val onClosed: () -> Unit = {},
) {
    /** Null: nothing is being added. */
    var batch by mutableStateOf<Batch?>(null)
        private set

    /** Some were sorted by the server; false: it couldn't, and each is a game of its own. */
    var isSuggested by mutableStateOf(false)
        private set
    var isAdding by mutableStateOf(false)
        private set
    var problem by mutableStateOf<Words?>(null)
        private set

    private val picked = mutableMapOf<Int, PickedFile>()
    private val sending = mutableMapOf<Int, Job>()
    private var sorting: Job? = null
    private val atOnce = Semaphore(2)

    /** [from]: the game whose settings they are added from. */
    fun add(files: List<PickedFile>, from: String? = null) {
        if (files.isEmpty() || isAdding) return
        scope.launch {
            val names = files.map { it.name() }
            var now = batch ?: Batch(names(), from)
            val first = now.books.maxOfOrNull { it.key + 1 } ?: 0
            names.forEach { now = now.plus(it) }
            batch = now
            now.books.filter { it.key >= first }.zip(files).forEach { (book, file) ->
                picked[book.key] = file
                send(book.key)
            }
        }
    }

    private fun names() = library.library.games.map { GameName(it.id, it.title) }

    fun change(edit: (Batch) -> Batch) {
        if (!isAdding) batch = batch?.let(edit)
    }

    /** One that didn't arrive. */
    fun retry(key: Int) {
        change { it.at(key, Stage.Waiting) }
        send(key)
    }

    /** It isn't added after all, and the server needn't keep it. */
    fun drop(key: Int) {
        sending.remove(key)?.cancel()
        val id = batch?.books?.find { it.key == key }?.id
        change { it.without(key) }
        forget(listOfNotNull(id))
        if (batch?.books?.isEmpty() == true) close()
    }

    fun add() {
        val now = batch?.takeIf { it.canAdd } ?: return
        if (isAdding) return
        isAdding = true
        problem = null
        scope.launch {
            val adding = now.toAdd()
            val isAdded = library.add(adding)
            isAdding = false
            if (!isAdded) {
                problem = words(R.string.the_rulebook_wasnt_added_check_your_connection_and_try_again)
                return@launch
            }
            forget(now.books.mapNotNull { it.id })
            close()
            onAdded(adding)
        }
    }

    fun discard() {
        if (isAdding) return
        val sent = batch?.books?.mapNotNull { it.id }.orEmpty()
        close()
        forget(sent)
    }

    private fun close() {
        sending.values.forEach(Job::cancel)
        sending.clear()
        sorting?.cancel()
        sorting = null
        picked.clear()
        batch = null
        isSuggested = false
        problem = null
        onClosed()
    }

    /** Unless a game has it. */
    private fun forget(books: List<String>) {
        books.filter { !library.library.hasBook(it) }.forEach { id ->
            scope.launch {
                try {
                    server.delete("/v1/rulebooks/$id")
                } catch (_: IOException) {
                } catch (_: ServerError) {
                }
            }
        }
    }

    // Sending, two at a time

    private fun send(key: Int) {
        val from = picked[key] ?: return
        sending[key] = scope.launch {
            val stage = try {
                atOnce.withPermit {
                    val file = try {
                        from.copy()
                    } catch (_: IOException) {
                        null // Taken back, or gone.
                    }
                    when {
                        file == null || !withContext(Dispatchers.IO) { file.isPDF() } -> Stage.Failed(notAPDF(key), canRetry = false)
                        file.length() > MOST_BYTES -> tooLarge
                        else -> {
                            upload(key, file)
                            null
                        }
                    }
                }
            } catch (_: IOException) {
                lost
            } catch (e: ServerError) {
                when (e.status) {
                    413 -> tooLarge
                    422 -> Stage.Failed(words(R.string.the_server_couldnt_read_this_rulebook_pdf), canRetry = false)
                    else -> lost
                }
            }
            sending.remove(key)
            if (stage != null) change { it.at(key, stage) }
            sort()
        }
    }

    private fun notAPDF(key: Int) = words(R.string.couldnt_open_as_a_pdf, batch?.books?.find { it.key == key }?.file.orEmpty())

    private suspend fun upload(key: Int, file: File) {
        change { it.at(key, Stage.Sending(0f)) }
        val sent = patiently {
            server.put("/v1/rulebooks", file, "application/pdf") { share ->
                // From another thread.
                scope.launch { change { b -> if (b.books.find { it.key == key }?.stage is Stage.Sending) b.at(key, if (share < 1) Stage.Sending(share) else Stage.Preparing) else b } }
            }
        }
        change { it.arrived(key, sent.getValue("id").jsonPrimitive.content, sent["language"]?.jsonPrimitive?.contentOrNull) }
    }

    /** Many books at once: the server takes a few a minute from each person. */
    private suspend fun <T> patiently(ask: suspend () -> T): T {
        while (true) {
            try {
                return ask()
            } catch (e: ServerError) {
                if (e.status != 429 || e.code == "daily_limit") throw e
                delay((e.retryAfter ?: 5).coerceIn(1, 60).seconds)
            }
        }
    }

    // Sorting, once all of them are there: together, so that a game's books are seen side by side

    private fun sort() {
        if (sorting?.isActive == true) return
        sorting = scope.launch {
            while (true) {
                val now = batch ?: return@launch
                val books = now.sorting.take(MOST_SORTED)
                if (books.isEmpty() || sending.isNotEmpty()) return@launch
                val sorted = suggest(books, now.from)
                if (sorted.suggestions.isNotEmpty()) isSuggested = true
                change { it.copy(games = names()).place(books.map { b -> b.key }, sorted.suggestions, sorted.languages) }
            }
        }
    }

    @Serializable
    private data class Sorted(val suggestions: List<Suggestion> = emptyList(), val languages: Map<String, String?> = emptyMap())

    private suspend fun suggest(books: List<NewBook>, from: String?): Sorted {
        // Shared from another app: My Games may not be here yet.
        if (!library.isLoaded) library.refresh()
        return try {
            json.decodeFromJsonElement(
                patiently {
                    server.post("/v1/rulebooks/sort", buildJsonObject {
                        putJsonArray("books") { books.forEach { b -> addJsonObject { put("id", b.id); put("name", b.file.take(300)) } } }
                        putJsonArray("games") {
                            library.library.games.forEach { g ->
                                addJsonObject { put("id", g.id); put("title", g.title); put("books", JsonArray(g.books.map { JsonPrimitive(it.title) })) }
                            }
                        }
                        if (from != null) put("game", from)
                    })
                },
            )
        } catch (_: IOException) {
            Sorted()
        } catch (_: ServerError) {
            Sorted()
        }
    }

    private companion object {
        /** The server's limits. */
        const val MOST_BYTES = 150L * 1024 * 1024
        const val MOST_SORTED = 30
        val tooLarge = Stage.Failed(words(R.string.this_rulebook_is_too_large_to_send), canRetry = false)
        val lost = Stage.Failed(words(R.string.the_rulebook_wasnt_added_check_your_connection_and_try_again), canRetry = true)
    }
}

/** Some start with a few other bytes. */
private fun File.isPDF(): Boolean = inputStream().use { from ->
    val start = ByteArray(1024)
    val read = from.read(start)
    read > 0 && String(start, 0, read, Charsets.ISO_8859_1).contains("%PDF-")
}
