package app.ackshually.viewer.library

import app.ackshually.viewer.server.SavedAnswer
import app.ackshually.viewer.server.json
import java.time.Duration
import java.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement

// Someone's games as the account keeps them (`Server/src/library.ts`). The rules are the iPhone's and the web's
// (`Web/app/library.ts`).

@Serializable
enum class BookRole {
    @SerialName("core") Core,
    @SerialName("add_on") AddOn,
}

/** [ticked]: an add-on in play the last time; core books always are. [language]: ISO 639-1, `multi`, or null while unknown. */
@Serializable
data class Book(val id: String, val title: String, val role: BookRole = BookRole.Core, val ticked: Boolean = true, val language: String? = null)

@Serializable
data class Game(
    val id: String,
    val title: String,
    val added: String,
    val lastOpened: String,
    val playLanguage: String? = null,
    val books: List<Book>,
    val deleted: Boolean = false,
) {
    val opened: Instant by lazy { Instant.parse(lastOpened) }

    /** The Chess every account starts with. */
    val isStarter: Boolean get() = id == STARTER

    /** As it came with the account: nobody has opened it. */
    val isUntouchedStarter: Boolean get() = isStarter && opened <= Instant.parse(added)

    /** The first core book's first page. */
    val coverBook: Book? get() = books.firstOrNull { it.role == BookRole.Core } ?: books.firstOrNull()

    /** The languages it can be played in: each with a core book. */
    val languages: List<String> get() = books.filter { it.role == BookRole.Core && it.language != null && it.language != MULTI }.mapNotNull { it.language }.distinct()

    /** The one chosen last, else the reader's, else the game's first; null for a game with no known language. */
    fun language(reader: String): String? = playLanguage?.takeIf { it in languages } ?: reader.takeIf { it in languages } ?: languages.firstOrNull()

    /** What the next question is asked about. */
    fun booksInPlay(language: String?): List<Book> = books.filter { (it.role == BookRole.Core || it.ticked) && it.isIn(language) }

    /** The add-ons on the table; null for a game that has none. */
    val addOnsInPlay: List<String>? get() = books.filter { it.role == BookRole.AddOn }.ifEmpty { null }?.filter { it.ticked }?.map { it.title }

    /** Add-ons that aren't on the table: the rules may mention them, and the answer should know. */
    fun notInPlay(language: String?): List<String> = books.filter { it.role == BookRole.AddOn && !it.ticked && it.isIn(language) }.map { it.title }
}

/** A book in several languages. */
const val MULTI = "multi"

private const val STARTER = "c4e55000-0000-4000-8000-000000000001"

/** A book in several languages, or of an unknown one, is never left out. */
private fun Book.isIn(language: String?) = language == null || this.language == null || this.language == MULTI || this.language == language

/** A conversation (the server calls it a session); people never see one. */
@Serializable
data class Conversation(val id: String, val game: String, val books: List<Book> = emptyList(), val deleted: Boolean = false)

@Serializable
data class Turn(
    val id: String,
    val session: String,
    val asked: String,
    val question: String,
    /** As it came: it goes back whole with the next question. */
    val answer: JsonObject,
    val rawText: String = "",
    val photos: List<String>? = null,
    val books: List<String>,
    val deleted: Boolean = false,
) {
    val saved: SavedAnswer by lazy { json.decodeFromJsonElement(answer) }
}

@Serializable
data class Changes(
    val games: List<Game> = emptyList(),
    val sessions: List<Conversation> = emptyList(),
    val turns: List<Turn> = emptyList(),
    val revision: Int,
    val more: Boolean = false,
)

/** Everything of one account. A new value for each change, so screens notice. */
data class Library(
    val revision: Int = 0,
    private val allGames: Map<String, Game> = emptyMap(),
    private val conversations: Map<String, Conversation> = emptyMap(),
    private val allTurns: Map<String, Turn> = emptyMap(),
) {
    /** Last used first. */
    val games: List<Game> = allGames.values.filter { !it.deleted }.sortedByDescending { it.opened }

    /** To keep. */
    val all: Changes get() = Changes(allGames.values.toList(), conversations.values.toList(), allTurns.values.toList(), revision)

    operator fun plus(c: Changes) = Library(
        revision = c.revision,
        allGames = allGames + c.games.associateBy { it.id },
        conversations = conversations + c.sessions.associateBy { it.id },
        allTurns = allTurns + c.turns.associateBy { it.id },
    )

    /** An answer that just came: the server saves it too, with the same id. */
    fun withAnswer(turn: Turn, conversation: Conversation) = copy(
        allGames = allGames + listOfNotNull(allGames[conversation.game]?.copy(lastOpened = turn.asked)).associateBy { it.id },
        conversations = conversations + (conversation.id to (conversations[conversation.id] ?: conversation)),
        allTurns = allTurns + (turn.id to turn),
    )

    /** A change made here, over what the server last said. */
    fun with(edit: GameEdit): Library = edit.on(allGames[edit.id])?.let { copy(allGames = allGames + (it.id to it)) } ?: this

    /** Also a deleted one: it can come back. */
    fun anyGame(id: String): Game? = allGames[id]

    /** In any game, deleted ones too. */
    fun hasBook(id: String): Boolean = allGames.values.any { g -> g.books.any { it.id == id } }

    fun game(id: String): Game? = allGames[id]?.takeIf { !it.deleted }

    fun conversation(id: String): Conversation? = conversations[id]?.takeIf { !it.deleted }

    fun turn(id: String): Turn? = allTurns[id]?.takeIf { !it.deleted }

    /** As they were asked. */
    private fun turns(conversation: String) = allTurns.values.filter { it.session == conversation && !it.deleted }.sortedBy { Instant.parse(it.asked) }

    /** Every question asked about a game, latest first. */
    fun questions(game: String): List<Turn> = allTurns.values.filter { !it.deleted && conversation(it.session)?.game == game }.sortedByDescending { Instant.parse(it.asked) }

    /** The answer a game opens on: its last one, if the evening goes on with the same books. */
    fun recent(game: String, books: List<Book>, now: Instant): Turn? {
        val last = questions(game).firstOrNull() ?: return null
        return last.takeIf { Duration.between(Instant.parse(it.asked), now) < EVENING && it.isAbout(books) }
    }

    /** What came before a question that follows [last]: up to it, asked about the same books. Earlier ones cite other pages. */
    fun history(last: Turn): List<Turn> = turns(last.session).let { all ->
        all.take(all.indexOfFirst { it.id == last.id } + 1).takeLastWhile { it.books == last.books }
    }

    private companion object {
        /** Later than this after the last question, a game opens on a fresh screen. */
        val EVENING: Duration = Duration.ofHours(4)
    }
}

/** In the same order: pages are counted through all of them. */
fun Turn.isAbout(books: List<Book>) = this.books == books.map { it.id }
