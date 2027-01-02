package app.ackshually.viewer.library

import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.law
import app.ackshually.viewer.support.library
import app.ackshually.viewer.support.river
import app.ackshually.viewer.support.root
import app.ackshually.viewer.support.turn
import java.time.Instant
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LibraryTest {
    private val now = Instant.parse("2027-01-02T20:00:00Z")

    @Test fun `a game opens on the evening's last answer`() {
        val l = library(turn("a", "2027-01-02T17:00:00Z"), turn("b", "2027-01-02T18:00:00Z"))
        assertEquals("b", l.recent("root", root.books, now)?.id)
        assertNull("four hours later", l.recent("root", root.books, now.plusSeconds(7200)))
        assertNull("other books", l.recent("root", listOf(law), now))
    }

    @Test fun `history stops where the books changed, and at the answer on screen`() {
        val l = library(
            turn("a", "2027-01-02T17:00:00Z", books = listOf("law")), turn("b", "2027-01-02T17:10:00Z"),
            turn("gone", "2027-01-02T17:15:00Z", deleted = true), turn("c", "2027-01-02T17:20:00Z"), turn("d", "2027-01-02T17:30:00Z"),
        )
        assertEquals(listOf("b", "c"), l.history(l.turn("c")!!).map { it.id })
    }

    @Test fun `books in play follow the language and the ticks`() {
        val french = Book("loi", "Loi de Root", language = "fr")
        val game = root.copy(books = listOf(law, french, river.copy(ticked = false)))
        assertEquals("fr", game.language("fr"))
        assertEquals(listOf(law), game.booksInPlay("en"))
        assertEquals(listOf("Riverfolk"), game.notInPlay("en"))
        assertEquals("en", game.copy(playLanguage = "en").language("fr"))
    }

    @Test fun `changes come in pages and wait for the last one`() = runBlocking {
        val web = ScriptedServer()
        web.on("/v1/library/changes", """{"games":[{"id":"g","title":"Root","added":"2026-12-01T10:00:00Z","lastOpened":"2026-12-01T10:00:00Z","books":[]}],"revision":3,"more":true}""")
        web.on("/v1/library/changes", """{"games":[{"id":"g","title":"Root","added":"2026-12-01T10:00:00Z","lastOpened":"2026-12-01T10:00:00Z","books":[],"deleted":true}],"revision":5}""")
        val model = LibraryModel(web.server)
        model.refresh()
        assertTrue(model.isLoaded)
        assertEquals(emptyList<Game>(), model.library.games)
        assertEquals(listOf("/v1/library/changes?since=0", "/v1/library/changes?since=3"), web.calls("/v1/library/changes").map { it.path })
        web.close()
        model.refresh()
        assertNotNull(model.problem)
    }
}
