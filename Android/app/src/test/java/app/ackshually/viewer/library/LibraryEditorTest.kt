package app.ackshually.viewer.library

import app.ackshually.viewer.support.ScriptedServer
import java.time.Instant
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Changing games: seen at once, saved as what changed, undone. */
class LibraryEditorTest {
    private class Table(val web: ScriptedServer, scope: CoroutineScope) {
        val library = LibraryModel(web.server)
        val editor = LibraryEditor(library, scope)
        val game get() = library.library.game("root")!!

        fun saved() = web.calls(CHANGES).filter { it.method == "POST" }.map { it.body!!.getValue("games").jsonArray.single().jsonObject }
        suspend fun saves(count: Int) = withTimeout(8_000) { while (saved().size < count) delay(5) }.let { library.save() }
    }

    private fun table(test: suspend Table.() -> Unit) = runBlocking {
        val web = ScriptedServer()
        val scope = CoroutineScope(coroutineContext + Job())
        web.replace(CHANGES) { if (it.method == "GET") MockResponse(body = GAMES) else MockResponse(body = SAVED) }
        try {
            Table(web, scope).apply { library.refresh() }.test()
        } finally {
            scope.cancel()
            web.close()
        }
    }

    @Test fun `only what changed is sent`() = table {
        editor.rename("root", "  Root, 2nd edition ")
        assertEquals("Root, 2nd edition", game.title)
        saves(1)
        assertEquals("""{"title":"Root, 2nd edition","id":"root"}""", saved().single().toString())
        editor.rename("root", "  ")
        assertEquals("Root, 2nd edition", game.title)
    }

    @Test fun `a book is removed, and comes back where it was`() = table {
        editor.remove("root", "river")
        assertEquals(listOf("law", "under"), game.books.map { it.id })
        editor.undo!!.undo()
        assertEquals(listOf("law", "river", "under"), game.books.map { it.id })
    }

    @Test fun `a game keeps a core book`() = table {
        editor.remove("root", "law")
        editor.setRole("root", "law", BookRole.AddOn)
        assertEquals(BookRole.Core, game.books.first { it.id == "law" }.role)
        assertNull(editor.undo)
        editor.setRole("root", "river", BookRole.Core)
        editor.setRole("root", "law", BookRole.AddOn)
        assertEquals(BookRole.AddOn, game.books.first { it.id == "law" }.role)
    }

    @Test fun `a deleted game comes back`() = table {
        editor.delete("root")
        assertNull(library.library.game("root"))
        assertTrue(library.library.hasBook("law"))
        editor.undo!!.undo()
        assertNotNull(library.library.game("root"))
    }

    @Test fun `without a connection a change stays, and goes with the next one`() = table {
        web.replace(CHANGES) { MockResponse(code = 503) }
        editor.play("root", "river", isIn = false)
        saves(1)
        library.refresh()
        assertFalse(game.books.first { it.id == "river" }.ticked)
        web.replace(CHANGES) { if (it.method == "GET") MockResponse(body = GAMES.replace("Root", "Woods")) else MockResponse(body = SAVED) }
        library.refresh()
        // The other device's new name, and this one's choice, sent before.
        assertTrue(saved().last().containsKey("books"))
        assertEquals(listOf("books", "id"), saved().last().keys.toList())
        assertEquals("Woods", game.title)
    }

    @Test fun `new books are added whole, or not at all`() = table {
        val night = Book("night", "Night", BookRole.AddOn)
        val adding = listOf(Adding("root", null, listOf(night, Book("law", "Again"))), Adding("azul", "Azul", listOf(Book("tiles", "Azul"))))
        web.replace(CHANGES) { MockResponse(code = 503) }
        assertFalse(library.add(adding, Instant.parse("2027-01-02T20:00:00Z")))
        assertNull(library.library.game("azul"))
        assertEquals(3, game.books.size)
        web.replace(CHANGES) { MockResponse(body = SAVED) }
        assertTrue(library.add(adding, Instant.parse("2027-01-02T20:00:00Z")))
        assertEquals(listOf("law", "river", "under", "night"), game.books.map { it.id })
        assertEquals("Azul", library.library.games.first().title)
    }

    @Test fun `what the server refuses isn't added`() = table {
        web.replace(CHANGES) { MockResponse(body = """{"revision":2,"rejected":[{"kind":"game","id":"azul","reason":"invalid","message":""}]}""") }
        assertFalse(library.add(listOf(Adding("azul", "Azul", listOf(Book("tiles", "Azul"))))))
        assertNull(library.library.game("azul"))
    }

    private companion object {
        const val CHANGES = "/v1/library/changes"
        const val SAVED = """{"revision":2,"rejected":[]}"""
        const val GAMES = """{"games":[{"id":"root","title":"Root","added":"2026-12-01T10:00:00Z","lastOpened":"2026-12-01T10:00:00Z","books":[
            {"id":"law","title":"Law of Root","role":"core","ticked":true,"language":"en"},{"id":"river","title":"Riverfolk","role":"add_on","ticked":true,"language":"en"},
            {"id":"under","title":"Underworld","role":"add_on","ticked":true,"language":null}]}],"revision":1}"""
    }
}
