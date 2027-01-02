package app.ackshually.viewer.add

import app.ackshually.viewer.library.BookRole
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The same rules as the web's `add-books.test.ts`. */
class BatchTest {
    private var ids = 0
    private val root = GameName("root", "Root")

    /** All of them on the server, waiting to be sorted. */
    private fun sent(vararg files: String, from: String? = null): Batch {
        val all = files.fold(Batch(listOf(root), from, newID = { "new${++ids}" })) { b, f -> b.plus(f) }
        return all.books.fold(all) { b, book -> b.arrived(book.key, "id${book.key}", null) }
    }

    private fun Batch.sorted(vararg suggestions: Suggestion) = place(books.map { it.key }, suggestions.toList(), mapOf("id0" to "fr"))
    private fun Batch.book(key: Int) = books.first { it.key == key }

    @Test fun `books go where they are suggested`() {
        val b = sent("river.pdf", "azul.pdf", "summer.pdf", "score.pdf").sorted(
            Suggestion("id0", "root", "Root", BookRole.AddOn, "Riverfolk"),
            Suggestion("id1", null, "Azul", BookRole.Core, "Azul"),
            Suggestion("id2", "gone", "azul", BookRole.AddOn, "Summer"),
            Suggestion("id3", null, "", BookRole.AddOn, "Score", "A score sheet", isNoRulebook = true),
        )
        assertEquals(listOf("Root" to false, "Azul" to true), b.groups.map { it.title to it.isNew })
        assertEquals(listOf("Azul", "Summer"), b.groups[1].books.map { it.title })
        assertEquals("A score sheet", b.leftOut.single().reason)
        assertEquals("fr", b.book(0).language)
        assertEquals(listOf(null, "Azul"), b.toAdd().map { it.title })
        assertFalse(b.edited)
    }

    @Test fun `without a suggestion each is its own game, or joins the one it was added from`() {
        val b = sent("law_of_root.pdf", "azul.PDF").sorted()
        assertEquals(listOf("law of root", "azul"), b.groups.map { it.title })
        val from = sent("river.pdf", from = "root").sorted()
        assertEquals("root" to BookRole.AddOn, from.book(0).let { it.game to it.role })
    }

    @Test fun `the same PDF twice stays once`() {
        val b = Batch().plus("a.pdf").plus("copy.pdf").arrived(0, "same", "en").arrived(1, "same", "en")
        assertEquals(listOf("a.pdf"), b.books.map { it.file })
    }

    @Test fun `a new game keeps a core book`() {
        val both = sent("azul.pdf", "summer.pdf").sorted(Suggestion("id0", null, "Azul", BookRole.Core, "Azul"), Suggestion("id1", null, "Azul", BookRole.AddOn, "Summer"))
        assertTrue(both.isLastCore(both.book(0)))
        assertEquals(BookRole.Core, both.setRole(0, BookRole.AddOn).book(0).role)
        val moved = both.move(0, "root")
        assertEquals(BookRole.AddOn, moved.book(0).role)
        assertEquals(BookRole.Core, moved.book(1).role)
        assertTrue(moved.edited)
        val alone = moved.move(1, null)
        assertEquals(listOf("Root"), alone.groups.map { it.title })
        assertNull(alone.book(1).game)
        assertEquals(listOf("Root", "Summer"), alone.moveToNewGame(1).groups.map { it.title })
    }

    @Test fun `it can be added once everything has arrived, without what failed`() {
        val b = sent("a.pdf", "b.pdf").plus("late.pdf")
        assertFalse(b.canAdd)
        val sorted = b.sorted()
        assertFalse(sorted.canAdd)
        assertTrue(sorted.at(2, Stage.Failed(app.ackshually.viewer.design.Words.Exactly("no"), canRetry = false)).canAdd)
    }

    @Test fun `new names are kept, empty ones aren't`() {
        val b = sent("a.pdf").sorted().let { it.renameGame(it.groups.single().id, " Azul ") }.rename(0, "  ")
        assertEquals("Azul" to "a", b.groups.single().let { it.title to it.books.single().title })
    }
}
