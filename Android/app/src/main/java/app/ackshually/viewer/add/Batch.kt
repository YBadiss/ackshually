package app.ackshually.viewer.add

import app.ackshually.viewer.design.Words
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.library.BookRole
import java.util.UUID
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// The books being added (S14), sorted into games before anything is saved. The rules are the iPhone's (Core's ImportBatch)
// and the web's (`Web/app/public/add/batch.ts`): a new game always has a core book.

/** How far a picked PDF has come. */
sealed interface Stage {
    data object Waiting : Stage

    /** [share]: how much of it is sent, from 0 to 1. */
    data class Sending(val share: Float) : Stage

    /** All of it is there; the server looks at it. */
    data object Preparing : Stage
    data object Sorting : Stage
    data object Placed : Stage
    data class Failed(val why: Words, val canRetry: Boolean) : Stage
}

/** [file]: its name. [id]: on the server, once it's there. [game]: once placed, where it goes; null: it's left out, and [reason] may say why. */
data class NewBook(
    val key: Int,
    val file: String,
    val title: String = titleOf(file),
    val role: BookRole = BookRole.Core,
    val language: String? = null,
    val id: String? = null,
    val stage: Stage = Stage.Waiting,
    val game: String? = null,
    val reason: String? = null,
)

/** A game that gets books. [isNew]: made by Add. */
data class NewGame(val id: String, val title: String, val isNew: Boolean, val books: List<NewBook>)

data class GameName(val id: String, val title: String)

/** Where the server would put a book. */
@Serializable
data class Suggestion(val id: String, val game: String? = null, val name: String, val role: BookRole, val title: String, val reason: String = "", @SerialName("notARulebook") val isNoRulebook: Boolean = false)

/** [games]: those in My Games. [from]: added from this one's settings. [edited]: something was changed by hand, so closing asks first. */
data class Batch(
    val games: List<GameName> = emptyList(),
    val from: String? = null,
    val books: List<NewBook> = emptyList(),
    /** New games' names, by id. */
    private val names: Map<String, String> = emptyMap(),
    val edited: Boolean = false,
    private val next: Int = 0,
    private val newID: () -> String = { UUID.randomUUID().toString() },
) {
    fun plus(file: String) = copy(books = books + NewBook(next, file), next = next + 1)

    fun without(key: Int) = copy(books = books.filter { it.key != key }).tidied()

    fun at(key: Int, stage: Stage) = changing(key) { it.copy(stage = stage) }

    /** The book is on the server. The same PDF picked twice stays once. */
    fun arrived(key: Int, id: String, language: String?): Batch =
        if (books.any { it.key != key && it.id == id }) without(key) else changing(key) { it.copy(id = id, language = language, stage = Stage.Sorting) }

    val sorting: List<NewBook> get() = books.filter { it.stage == Stage.Sorting }

    val canAdd: Boolean get() = books.none { it.isComing } && books.any { it.stage == Stage.Placed && it.game != null }

    /** Places [keys] as suggested; one without a suggestion becomes a new game, or joins the game it was added from. */
    fun place(keys: List<Int>, suggestions: List<Suggestion>, languages: Map<String, String?> = emptyMap()): Batch =
        keys.fold(this) { batch, key ->
            val book = batch.books.find { it.key == key && it.stage == Stage.Sorting } ?: return@fold batch
            val s = suggestions.find { it.id == book.id }
            val named = when {
                s == null -> if (from != null) batch to from else batch.newGame(book.title)
                s.isNoRulebook -> batch to null
                s.game != null && games.any { it.id == s.game } -> batch to s.game
                else -> batch.named(s.name)
            }
            named.first.changing(key) {
                it.copy(
                    stage = Stage.Placed,
                    game = named.second,
                    title = s?.title ?: it.title,
                    role = s?.role ?: if (from != null) BookRole.AddOn else BookRole.Core,
                    reason = s?.reason?.ifBlank { null },
                    language = it.language ?: languages[it.id],
                )
            }
        }.tidied()

    /** To one of the games here or in My Games; null: left out. */
    fun move(key: Int, to: String?): Batch = changing(key) {
        // A game in My Games has its core books already.
        it.copy(game = to, role = if (to != null && to !in names && it.game != to) BookRole.AddOn else it.role)
    }.copy(edited = true).tidied()

    fun moveToNewGame(key: Int): Batch {
        val book = books.find { it.key == key } ?: return this
        val (batch, game) = newGame(book.title)
        return batch.changing(key) { it.copy(game = game, role = BookRole.Core) }.copy(edited = true).tidied()
    }

    fun setRole(key: Int, role: BookRole): Batch = edit(key) { if (role == BookRole.AddOn && isLastCore(it)) it else it.copy(role = role) }

    fun setLanguage(key: Int, language: String): Batch = edit(key) { it.copy(language = language) }

    fun rename(key: Int, title: String): Batch = if (title.isBlank()) this else edit(key) { it.copy(title = title.trim()) }

    fun renameGame(id: String, title: String): Batch = if (title.isBlank() || id !in names) this else copy(names = names + (id to title.trim()), edited = true)

    /** The only core book of a new game. */
    fun isLastCore(book: NewBook): Boolean = book.role == BookRole.Core && book.game in names && of(book.game).count { it.role == BookRole.Core } == 1

    /** In the order their first book came. */
    val groups: List<NewGame>
        get() = books.filter { it.stage == Stage.Placed }.mapNotNull { it.game }.distinct().map { id ->
            NewGame(id, names[id] ?: games.find { it.id == id }?.title.orEmpty(), id in names, of(id))
        }

    val leftOut: List<NewBook> get() = books.filter { it.stage == Stage.Placed && it.game == null }

    /** Where [book] could go instead: the other games here, then the rest of My Games. */
    fun others(book: NewBook): List<GameName> {
        val here = groups.filter { it.id != book.game }.map { GameName(it.id, it.title) }
        return here + games.filter { g -> g.id != book.game && here.none { it.id == g.id } }
    }

    /** It already is a new game by itself. */
    fun isAlone(book: NewBook): Boolean = book.game in names && of(book.game).size == 1

    fun toAdd(): List<Adding> = groups.map { g ->
        Adding(g.id, g.title.takeIf { g.isNew }, g.books.map { Book(it.id!!, it.title, it.role, ticked = true, it.language) })
    }

    private fun of(game: String?) = books.filter { it.stage == Stage.Placed && it.game == game }

    private fun changing(key: Int, change: (NewBook) -> NewBook) = copy(books = books.map { if (it.key == key) change(it) else it })

    private fun edit(key: Int, change: (NewBook) -> NewBook) = changing(key, change).copy(edited = true)

    private fun named(name: String): Pair<Batch, String> = names.entries.find { it.value.equals(name, ignoreCase = true) }?.let { this to it.key } ?: newGame(name)

    private fun newGame(name: String): Pair<Batch, String> = newID().let { copy(names = names + (it to name)) to it }

    /** New games without books go, and the others keep a core book. */
    private fun tidied(): Batch = names.keys.fold(this) { batch, id ->
        val books = batch.of(id)
        when {
            books.isEmpty() -> batch.copy(names = batch.names - id)
            books.none { it.role == BookRole.Core } -> batch.changing(books.first().key) { it.copy(role = BookRole.Core) }
            else -> batch
        }
    }
}

/** On its way to a place. */
val NewBook.isComing: Boolean get() = stage != Stage.Placed && stage !is Stage.Failed

/** "law_of_root.pdf" → "law of root". */
fun titleOf(file: String): String = file.replace(Regex("\\.pdf$", RegexOption.IGNORE_CASE), "").replace(Regex("[_\\s]+"), " ").trim().ifEmpty { file }
