package app.ackshually.viewer.library

import androidx.annotation.StringRes
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** What was just taken away, and how to bring it back. */
class Undo(val said: Words, val undo: () -> Unit)

/** The changes people make to their games, in My Games and Game Settings: seen at once, then saved. */
class LibraryEditor(private val library: LibraryModel, private val scope: CoroutineScope) {
    /** The last thing taken away. */
    var undo by mutableStateOf<Undo?>(null)
        private set

    fun rename(game: String, title: String) = named(title) { edit(game) { it.copy(title = title.tidy()) } }

    fun delete(game: String) {
        val title = library.library.game(game)?.title ?: return
        edit(game) { it.copy(deleted = true) }
        offer(R.string.deleted, title) { edit(game) { it.copy(deleted = false) } }
    }

    fun play(game: String, book: String, isIn: Boolean) = edit(game) { g -> g.changing(book) { it.copy(ticked = isIn) } }

    fun setLanguage(game: String, language: String) = edit(game) { it.copy(playLanguage = language) }

    fun setRole(game: String, book: String, role: BookRole) = edit(game) { g ->
        g.changing(book) { if (role == BookRole.AddOn && g.isLastCore(it)) it else it.copy(role = role) }
    }

    fun renameBook(game: String, book: String, title: String) = named(title) { edit(game) { g -> g.changing(book) { it.copy(title = title.tidy()) } } }

    fun setBookLanguage(game: String, book: String, language: String) = edit(game) { g -> g.changing(book) { it.copy(language = language) } }

    fun remove(game: String, book: String) {
        val g = library.library.game(game) ?: return
        val at = g.books.indexOfFirst { it.id == book }
        val gone = g.books.getOrNull(at)?.takeIf { g.removal(it) == Removal.Undoable } ?: return
        edit(game) { it.without(book) }
        offer(R.string.removed, gone.title) { edit(game) { it.with(gone, at) } }
    }

    /** The offer to undo went away. */
    fun forgetUndo(u: Undo) {
        if (undo === u) undo = null
    }

    fun clear() {
        undo = null
    }

    private fun offer(@StringRes said: Int, title: String, back: () -> Unit) {
        undo = Undo(words(said, title), back)
    }

    private fun named(title: String, change: () -> Unit) {
        if (title.isNotBlank()) change()
    }

    private fun String.tidy() = trim().take(LONGEST)

    private fun edit(game: String, change: (Game) -> Game) {
        library.edit(game, change)
        scope.launch { library.save() }
    }
}
