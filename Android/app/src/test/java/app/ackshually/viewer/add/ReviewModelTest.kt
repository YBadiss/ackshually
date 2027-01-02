package app.ackshually.viewer.add

import app.ackshually.viewer.R
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Adding
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.support.ScriptedServer
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** PDFs someone brings, from picked to added, on a scripted server. */
class ReviewModelTest {
    @get:Rule val folder = TemporaryFolder()

    private class Table(val web: ScriptedServer, scope: CoroutineScope, private val folder: TemporaryFolder) {
        val added = mutableListOf<List<Adding>>()
        val library = LibraryModel(web.server)
        private var copies = 0
        val model = ReviewModel(web.server, library, scope, { added += it })

        fun pick(vararg files: Pair<String, String>) = model.add(files.map { (name, text) ->
            object : PickedFile {
                override suspend fun name() = name
                override suspend fun copy() = File(folder.root, "${copies++}.pdf").apply { writeText(text) }
            }
        })

        suspend fun until(what: () -> Boolean) = withTimeout(8_000) { while (!what()) delay(5) }
        suspend fun sorted() = until { model.batch?.books?.all { !it.isComing } == true }
        fun sent(path: String, method: String) = web.calls(path).filter { it.method == method }
    }

    private fun table(test: suspend Table.() -> Unit) = runBlocking {
        val web = ScriptedServer()
        val scope = CoroutineScope(coroutineContext + Job())
        web.on("/v1/library/changes", """{"games":[],"revision":1,"rejected":[]}""")
        try {
            Table(web, scope, folder).test()
        } finally {
            scope.cancel()
            web.close()
        }
    }

    private val sorted = """{"suggestions":[{"id":"a","game":null,"name":"Azul","role":"core","title":"Azul","reason":"","notARulebook":false},
        {"id":"b","game":null,"name":"Azul","role":"add_on","title":"Score","reason":"A score sheet","notARulebook":true}],"languages":{"a":"en"}}"""

    @Test fun `they are sent, sorted together, and added`() = table {
        web.on(BOOKS, """{"id":"a","language":null}""")
        web.on(BOOKS, """{"id":"b","language":null}""")
        web.on("$BOOKS/b", "{}")
        web.on(SORT, sorted)
        pick("azul.pdf" to PDF, "score.pdf" to PDF)
        sorted()
        assertEquals(1, web.calls(SORT).size)
        assertTrue(model.isSuggested)
        assertEquals("en", model.batch!!.groups.single().books.single().language)
        model.add()
        until { added.isNotEmpty() }
        assertNull(model.batch)
        assertEquals("Azul", library.library.games.single().title)
        // The server needn't keep the one left out.
        until { sent("$BOOKS/b", "DELETE").isNotEmpty() }
        assertTrue(sent("$BOOKS/a", "DELETE").isEmpty())
    }

    @Test fun `a busy server is waited for, and one that can't sort leaves each its own game`() = table {
        web.reply(BOOKS) { MockResponse.Builder().code(429).addHeader("Retry-After", "1").body("{}").build() }
        web.on(BOOKS, """{"id":"a","language":"en"}""")
        web.on(SORT, "{}", status = 500)
        pick("law_of_root.pdf" to PDF)
        sorted()
        assertFalse(model.isSuggested)
        assertEquals("law of root", model.batch!!.groups.single().title)
    }

    @Test fun `what isn't a PDF says so, and what didn't arrive can be sent again`() = table {
        web.on(BOOKS, "{}", status = 502)
        web.on(BOOKS, """{"id":"a","language":"en"}""")
        web.on(SORT, sorted)
        pick("notes.txt" to "hello", "azul.pdf" to PDF)
        sorted()
        assertEquals(Stage.Failed(words(R.string.couldnt_open_as_a_pdf, "notes.txt"), canRetry = false), model.batch!!.books[0].stage)
        assertTrue((model.batch!!.books[1].stage as Stage.Failed).canRetry)
        assertFalse(model.batch!!.canAdd)
        model.retry(1)
        until { model.batch!!.canAdd }
        model.drop(0)
        assertEquals(1, model.batch!!.books.size)
    }

    @Test fun `discarded, the server forgets them and nothing was saved`() = table {
        web.on(BOOKS, """{"id":"a","language":"en"}""")
        web.on("$BOOKS/a", "{}")
        web.on(SORT, sorted)
        pick("azul.pdf" to PDF)
        sorted()
        model.discard()
        assertNull(model.batch)
        until { sent("$BOOKS/a", "DELETE").size == 1 }
        assertTrue(library.library.games.isEmpty())
    }

    private companion object {
        const val BOOKS = "/v1/rulebooks"
        const val SORT = "/v1/rulebooks/sort"
        const val PDF = "%PDF-1.7 rules"
    }
}
