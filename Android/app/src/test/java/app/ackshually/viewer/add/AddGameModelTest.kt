package app.ackshually.viewer.add

import app.ackshually.viewer.R
import app.ackshually.viewer.add.AddGameModel.Search
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.BookRole
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.root
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Add a Game by its name, on a scripted server. */
class AddGameModelTest {
    private class Table(val web: ScriptedServer, scope: CoroutineScope) {
        val added = mutableListOf<Adding>()
        val model = AddGameModel(web.server, LibraryModel(web.server), "en", scope) { added += it }

        suspend fun until(what: () -> Boolean) = withTimeout(8_000) { while (!what()) delay(5) }
        suspend fun search(name: String) {
            model.name = name
            model.start()
            until { model.search == Search.Done }
        }
    }

    private fun table(test: suspend Table.() -> Unit) = runBlocking {
        val web = ScriptedServer()
        val scope = CoroutineScope(coroutineContext + Job())
        try {
            Table(web, scope).test()
        } finally {
            scope.cancel()
            web.close()
        }
    }

    private fun found(id: String, rank: Int) = """{"type":"found","id":"$id","title":"Azul $id","site":"example.com","pages":6,"language":"en","rank":$rank}"""
    private val done = """{"type":"done"}"""

    @Test fun `the best is first, whichever came first, and it becomes a game`() = table {
        web.on(FIND, listOf(found("b", 1), found("a", 0), done).joinToString("\n", postfix = "\n"))
        web.on("/v1/rulebooks/found/a", """{"id":"a","language":"fr"}""")
        web.on("/v1/library/changes", """{"revision":1,"rejected":[]}""")
        search("  azul ")
        assertEquals(listOf("a", "b"), model.found.map { it.id })
        model.choose(model.found.first())
        model.add()
        until { added.isNotEmpty() }
        assertEquals("Azul", added.single().title)
        assertEquals("fr", added.single().books.single().language)
    }

    @Test fun `a search that stops half-way has failed, and keeps what it found`() = table {
        web.on(FIND, found("a", 0) + "\n")
        search("azul")
        assertEquals(words(R.string.the_search_failed_try_again), model.problem)
        assertEquals(1, model.found.size)
        web.replace(FIND) { MockResponse(code = 429, body = """{"error":{"code":"daily_limit"}}""") }
        search("azul")
        assertEquals(words(R.string.no_more_searches_today_back_tomorrow), model.problem)
    }

    @Test fun `what the server no longer has is searched for again`() = table {
        web.on(FIND, found("a", 0) + "\n" + done + "\n")
        search("azul")
        model.choose(model.found.single())
        model.add()
        until { web.calls(FIND).size == 2 && model.search == Search.Done }
        assertNull(model.chosen)
        assertTrue(added.isEmpty())
    }

    @Test fun `it joins the game of that name as an add-on`() {
        val book = Found("a", "Riverfolk", "example.com", 6, "en", 0)
        assertEquals(Adding("root", null, adding(book, "ROOT!", listOf(root), null).books), adding(book, "ROOT!", listOf(root), null))
        assertEquals(BookRole.AddOn, adding(book, "root", listOf(root), null).books.single().role)
        assertEquals("root", adding(book, "Riverfolk", listOf(root), "root").game)
        assertEquals("Azul" to BookRole.Core, adding(book, " azul", listOf(root), null).let { it.title to it.books.single().role })
    }

    private companion object {
        const val FIND = "/v1/rulebooks/find"
    }
}
