package app.ackshually.viewer.library

import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.turn
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import mockwebserver3.MockResponse
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** The phone's own copy of the games: between launches, without a connection, and from one account to another. */
class OfflineTest {
    @get:Rule val folder = TemporaryFolder()
    private val web = ScriptedServer()
    private val files by lazy { LibraryFiles(folder.root) }

    @Before fun online() = web.replace(CHANGES) { if (it.method == "GET") MockResponse(body = GAMES) else MockResponse(body = """{"revision":8,"rejected":[]}""") }

    @After fun close() = web.close()

    private fun offline() = web.replace(CHANGES) { MockResponse(code = 503) }

    /** The app, from its start to Android closing it. */
    private fun launch(account: String = "sam", use: suspend LibraryModel.() -> Unit) = runBlocking {
        val model = LibraryModel(web.server, files)
        val keeping = launch { model.keep() }
        model.open(account)
        model.use()
        // The last change is written soon after, not at once.
        delay(150)
        keeping.cancel()
    }

    private fun sent() = web.calls(CHANGES).filter { it.method == "POST" }.map { it.body.toString() }

    @Test fun `the games are there without a connection`() {
        launch {
            refresh()
            add(turn("q", "2027-01-02T10:00:00Z", "s1"), Conversation("s1", "root"))
            keepQuotes("q", listOf(Quote(3, emptyList())))
        }
        offline()
        launch {
            assertTrue(isLoaded)
            refresh()
            assertEquals("Root", library.games.single().title)
            assertEquals(listOf("q"), library.questions("root").map { it.id })
            assertEquals(3, quotes("q")!!.single().page)
            assertFalse(isUpToDate)
        }
        online()
        launch { refresh() }
        assertEquals("only what is new is asked for", "$CHANGES?since=7", web.calls.last { it.method == "GET" }.path)
    }

    @Test fun `a change made without a connection is sent at the next launch`() {
        launch { refresh() }
        offline()
        launch { edit("root") { it.copy(title = "Woods") } }
        val before = sent().size
        online()
        launch {
            assertEquals("Woods", library.games.single().title)
            refresh()
            assertTrue(isUpToDate)
        }
        assertEquals(listOf("""{"games":[{"title":"Woods","id":"root"}]}"""), sent().drop(before))
        launch { refresh() }
        assertEquals("once", before + 1, sent().size)
    }

    @Test fun `each account has its own, and signing out removes them`() {
        launch { refresh() }
        launch("kim") { assertTrue(library.games.isEmpty()) }
        launch {
            assertEquals(1, library.games.size)
            forget()
        }
        assertNull(runBlocking { files.read("sam") })
    }

    @Test fun `closed while the server answers, nothing of theirs stays`() = launch {
        web.replace(CHANGES) { MockResponse.Builder().body(GAMES).headersDelay(300, java.util.concurrent.TimeUnit.MILLISECONDS).build() }
        kotlinx.coroutines.coroutineScope {
            launch { refresh() }
            withTimeout(5_000) { while (web.calls(CHANGES).isEmpty()) delay(5) }
            close()
        }
        assertTrue(library.games.isEmpty())
        assertFalse(isLoaded)
    }

    @Test fun `a file that can't be read is as good as none`() {
        launch { refresh() }
        folder.root.listFiles()!!.single().writeText("{\"known\":")
        launch {
            assertFalse(isLoaded)
            refresh()
            assertNotNull(library.game("root"))
        }
    }

    private companion object {
        const val CHANGES = "/v1/library/changes"
        const val GAMES = """{"games":[{"id":"root","title":"Root","added":"2026-12-01T10:00:00Z","lastOpened":"2026-12-01T10:00:00Z","books":[{"id":"law","title":"Law","role":"core","ticked":true,"language":"en"}]}],"revision":7}"""
    }
}
