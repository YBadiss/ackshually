package app.ackshually.viewer.ask

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.LiveAnswer
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.answer.evidenceOf
import app.ackshually.viewer.answer.quote
import app.ackshually.viewer.answer.quotes
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.library.BookRole
import app.ackshually.viewer.library.Conversation
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.library.Turn
import app.ackshually.viewer.library.isAbout
import app.ackshually.viewer.photo.PhotoSource
import app.ackshually.viewer.server.AnswerEvent
import app.ackshually.viewer.server.MatchOutcome
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.SignedOut
import app.ackshually.viewer.server.answerEvent
import app.ackshually.viewer.server.json
import java.io.IOException
import java.net.ConnectException
import java.net.UnknownHostException
import java.time.Instant
import java.util.UUID
import kotlin.io.encoding.Base64
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.minutes
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/** An answer and the books it was asked with. [isSaved]: whole, so the next question can follow it. */
data class ShownAnswer(val id: String, val answer: LiveAnswer, val books: List<Book>, val isSaved: Boolean)

/** One question on its way. */
private data class Asked(val id: String, val at: Instant, val question: Question, val conversation: Conversation, val books: List<Book>)

/**
 * The conversation about a game: the answer on screen, and the question being asked. The next question follows that answer,
 * unless the books changed. Nothing is saved until there is an answer.
 */
class AnswerSession(
    private val game: () -> Game,
    /** In play now: what the next question is about. */
    private val books: () -> List<Book>,
    private val language: () -> String?,
    /** The app's: the answer is written in it. */
    private val reader: String,
    private val server: Server,
    private val library: LibraryModel,
    private val photos: PhotoSource,
    private val now: () -> Instant = Instant::now,
) {
    var shown by mutableStateOf<ShownAnswer?>(null)
        private set
    private var asked: Asked? = null

    /** The last whole answer that was on screen: the next question follows it. */
    private var follows: String? = null

    /** The answer a game opens on: the evening's last one. Nothing when its quotes can't be placed now. */
    suspend fun openRecent() {
        val turn = library.library.recent(game().id, books(), now()) ?: return
        val answer = placedOrNull(turn) ?: return
        if (shown == null && asked == null) show(answer)
    }

    /** One of Your Questions: read at once, and its quotes are shown when they are found again. The next question follows it. */
    suspend fun open(turn: Turn) {
        asked = null
        show(unplaced(turn))
        placedOrNull(turn)?.let { if (shown?.id == turn.id) shown = it }
    }

    /** The books changed: the next question starts afresh. */
    fun startAfresh() {
        if (asked != null) return
        shown = null
        follows = null
    }

    /** Nobody waits for the question any more. The server finishes it, and it goes in Your Questions. */
    fun letGo() {
        if (asked != null) giveUp(null)
        asked = null
    }

    /**
     * Null once it's answered, else why it isn't. [onShort]: as soon as there is a short answer, once. Cancelled: nobody waits
     * any more, and the server finishes by itself.
     */
    suspend fun ask(question: Question, onShort: (String) -> Unit = {}): Words? {
        val before = shown
        val books = books()
        val pictures = try {
            question.photos.map { photos.read(it) }
        } catch (_: IOException) {
            return unreachable
        }
        val last = follows?.let { library.library.turn(it) }?.takeIf { it.isAbout(books) }
        val started = now()
        val q = Asked(UUID.randomUUID().toString(), started, question, conversation(last, books), books)
        asked = q
        var isShort = false
        fun tell() {
            val short = shown?.takeIf { it.id == q.id }?.answer?.short.orEmpty()
            if (isShort || short.isEmpty()) return
            isShort = true
            onShort(short)
        }
        val problem = try {
            stream(q, request(q, last, pictures), ::tell)
            null
        } catch (e: IOException) {
            // Never left the phone: nobody is finishing it.
            if (e is ConnectException || e is UnknownHostException || e is SignedOut) unreachable else recover(q.id).also { tell() }
        } catch (e: ServerError) {
            e.why(game().title)
        }
        if (asked == q) asked = null
        if (problem != null) giveUp(before)
        return problem
    }

    /** Stop: the server doesn't finish it, nor save it. Steps that have arrived stay; true when there are some. */
    suspend fun stop(): Boolean {
        val q = asked ?: return false
        asked = null
        val kept = giveUp(shown?.takeIf { it.id != q.id })
        try {
            server.post("/v1/answer/stop", buildJsonObject { put("id", q.id) })
        } catch (_: IOException) {
        } catch (_: ServerError) {
        }
        return kept
    }

    private fun conversation(last: Turn?, books: List<Book>): Conversation =
        last?.let { library.library.conversation(it.session) } ?: Conversation(UUID.randomUUID().toString(), game().id, books)

    private suspend fun stream(q: Asked, request: JsonObject, onChange: () -> Unit) {
        var done = false
        server.lines("/v1/answer", request).collect { line ->
            val event = answerEvent(line) ?: return@collect
            if (event == AnswerEvent.Failed) throw ServerError(502, null, JsonObject(emptyMap()), null)
            val answer = (shown?.takeIf { it.id == q.id }?.answer ?: LiveAnswer(q.question.text, photos = q.question.photos)).after(event)
            // Saved before it's shown as done: a question waiting for the end follows it.
            if (event is AnswerEvent.Completed) {
                done = true
                if (event.answer != null) {
                    val photos = q.question.photos.ifEmpty { null }
                    library.add(Turn(q.id, q.conversation.id, q.at.toString(), q.question.text, event.answer, event.rawText, photos, q.books.map { it.id }), q.conversation)
                    library.keepQuotes(q.id, answer.quotes)
                }
                follows = q.id
            }
            shown = ShownAnswer(q.id, answer, q.books, isSaved = done)
            onChange()
        }
        if (!done) throw IOException("The answer stopped half-way")
    }

    /** The connection went: the server still finishes the answer and saves it, so it's read from there. */
    private suspend fun recover(id: String): Words? {
        val found = withTimeoutOrNull(RECOVER_FOR) {
            while (true) {
                library.refresh()
                library.library.turn(id)?.let { placedOrNull(it) }?.let { return@withTimeoutOrNull it }
                delay(LOOK_EVERY)
            }
        } as ShownAnswer?
        if (found == null) return unreachable
        show(found)
        return null
    }

    private fun show(answer: ShownAnswer) {
        shown = answer
        follows = answer.id
    }

    /** Keeps the steps that have arrived; with none, the screen is as it was before the question. */
    private fun giveUp(before: ShownAnswer?): Boolean {
        val half = shown?.takeIf { it.answer.isBusy } ?: return false
        val kept = half.answer.stopped()
        shown = kept?.let { half.copy(answer = it) } ?: before
        return kept != null
    }

    private suspend fun placedOrNull(turn: Turn): ShownAnswer? = try {
        placed(turn)
    } catch (_: IOException) {
        null
    } catch (_: ServerError) {
        null
    }

    private fun booksOf(turn: Turn): List<Book> {
        val known = game().books + library.library.conversation(turn.session)?.books.orEmpty()
        return turn.books.map { id -> known.firstOrNull { it.id == id } ?: Book(id, "") }
    }

    /** With the pages its quotes are on. */
    private fun unplaced(turn: Turn) =
        ShownAnswer(turn.id, LiveAnswer.of(turn.question, turn.saved, evidenceOf(turn.saved).map { Quote(it.page, emptyList()) }, turn.photos.orEmpty()), booksOf(turn), isSaved = true)

    /** The account keeps an answer's quotes, not where they are: the server finds them, once for this phone. */
    private suspend fun placed(turn: Turn): ShownAnswer {
        val of = booksOf(turn)
        val evidence = evidenceOf(turn.saved)
        fun with(quotes: List<Quote>) = ShownAnswer(turn.id, LiveAnswer.of(turn.question, turn.saved, quotes, turn.photos.orEmpty()), of, isSaved = true)
        library.quotes(turn.id)?.takeIf { it.size == evidence.size }?.let { return with(it) }
        val request = buildJsonObject {
            put("books", references(of))
            putJsonArray("quotes") { evidence.forEach { e -> addJsonObject { put("page", e.page); put("quote", e.quote) } } }
        }
        val outcomes = try {
            json.decodeFromJsonElement<Outcomes>(server.post("/v1/rulebooks/highlights", request)).outcomes
        } catch (e: ServerError) {
            // A book that's gone: the answer still reads well without its highlights.
            if (e.status == 404) null else throw e
        }
        val quotes = evidence.mapIndexed { i, e -> quote(e, outcomes?.getOrNull(i)) }
        if (outcomes != null) library.keepQuotes(turn.id, quotes)
        return with(quotes)
    }

    @Serializable
    private data class Outcomes(val outcomes: List<MatchOutcome?>)

    private fun request(q: Asked, last: Turn?, pictures: List<ByteArray>): JsonObject = buildJsonObject {
        val g = game()
        val at = q.at.toString()
        put("books", references(q.books))
        put("gameTitle", g.title)
        put("notInPlay", JsonArray(g.notInPlay(language()).map(::JsonPrimitive)))
        put("question", q.question.text)
        if (pictures.isNotEmpty()) put("photos", JsonArray(pictures.map { JsonPrimitive(Base64.encode(it)) }))
        putJsonArray("history") {
            last?.let { library.library.history(it) }?.forEach { t ->
                addJsonObject {
                    put("question", t.question)
                    put("answer", t.answer)
                    put("rawAssistantText", t.rawText)
                    if (!t.photos.isNullOrEmpty()) put("photos", JsonArray(t.photos.map(::JsonPrimitive)))
                }
            }
        }
        put("language", reader)
        // This app shows `needs_more` and what steps score.
        put("kinds", true)
        // The short answer: Talk and Rules share one prompt. `aloud`: whether it will be heard.
        put("spoken", true)
        put("aloud", q.question.aloud)
        putJsonObject("save") {
            put("id", q.id)
            put("asked", at)
            putJsonObject("session") {
                put("id", q.conversation.id)
                put("ended", JsonNull)
                if (last == null) {
                    put("game", g.id)
                    put("started", at)
                    put("language", language())
                    put("books", json.encodeToJsonElement(q.books))
                }
            }
            putJsonObject("game") { put("id", g.id); put("lastOpened", at) }
        }
    }

    private companion object {
        val RECOVER_FOR = 3.minutes
        val LOOK_EVERY = 2500.milliseconds
    }
}

/** The books as the server's routes take them. */
fun references(books: List<Book>) = JsonArray(
    books.map { buildJsonObject { put("id", it.id); put("title", it.title); put("role", if (it.role == BookRole.Core) "core" else "add_on") } },
)

val unreachable = words(R.string.couldnt_reach_the_server_check_your_connection_and_try_again)

/** Why a question about [title] got no answer. */
fun ServerError.why(title: String): Words = when {
    code == "daily_limit" || (status == 429 && retryAfter == null) -> words(R.string.out_of_questions_for_today_back_tomorrow)
    code == "still_reading" -> words(R.string.im_still_reading_this_one_try_again_in_a_minute)
    status == 429 -> words(R.string.one_at_a_time_try_again_in_a_moment)
    status == 404 -> words(R.string.couldnt_open_the_rulebooks_of, title)
    status == 503 || status == 529 -> words(R.string.busy_night_try_again_in_a_moment)
    else -> words(R.string.no_answer_came_back_try_again_in_a_moment)
}
