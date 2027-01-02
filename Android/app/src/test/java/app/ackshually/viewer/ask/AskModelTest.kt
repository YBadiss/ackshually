package app.ackshually.viewer.ask

import app.ackshually.viewer.R
import app.ackshually.viewer.answer.AnswerPhase
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.Conversation
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.support.ANSWER
import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.law
import app.ackshually.viewer.support.root
import app.ackshually.viewer.support.turn
import java.time.Instant
import java.util.concurrent.TimeUnit
import kotlin.io.encoding.Base64
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Asking, from the bar to the saved answer, on a scripted server. */
class AskModelTest {
    private class Table(val web: ScriptedServer, scope: CoroutineScope) {
        val library = LibraryModel(web.server)
        var books = root.books
        val session = AnswerSession({ root }, { books }, { "en" }, "en", web.server, library, { id -> "jpeg $id".toByteArray() }) { Instant.parse("2027-01-02T20:00:00Z") }
        val ask = AskModel(session, scope)

        fun send(q: String) {
            ask.draft = q
            ask.send()
        }

        suspend fun until(what: () -> Boolean) = withTimeout(8_000) { while (!what()) delay(5) }
        suspend fun answered() = until { ask.question == null }
        fun asked() = web.calls("/v1/answer").map { it.body!! }
    }

    private fun table(test: suspend Table.() -> Unit) = runBlocking {
        val web = ScriptedServer()
        val scope = CoroutineScope(coroutineContext + Job())
        web.on("/v1/library/changes", """{"games":[{"id":"root","title":"Root","added":"2026-12-01T10:00:00Z","lastOpened":"2026-12-01T10:00:00Z","books":[]}],"revision":1}""")
        web.on("/v1/answer/stop", "{}")
        try {
            Table(web, scope).apply { library.refresh() }.test()
        } finally {
            scope.cancel()
            web.close()
        }
    }

    private val start = """{"type":"first_token"}
{"type":"verdict","text":"Yes, twice."}
{"type":"step","index":0,"step":{"title":"Moves","text":"Take two moves.","evidence":[]}}
"""
    private val whole = start + """{"type":"completed","result":{"answer":$ANSWER,"rawText":"raw"}}
"""

    private fun slow(text: String) = MockResponse.Builder().body(text).throttleBody(60, 60, TimeUnit.MILLISECONDS).build()

    @Test fun `an answer is kept, and the next question follows it`() = table {
        web.on("/v1/answer", whole)
        send("Can I move twice?")
        assertEquals("", ask.draft)
        answered()
        assertEquals(AnswerPhase.Done, session.shown?.answer?.phase)
        send("And then?")
        answered()
        val (first, second) = asked()
        assertEquals(0, first["history"]!!.jsonArray.size)
        assertEquals("raw", second["history"]!!.jsonArray.single().jsonObject["rawAssistantText"]!!.jsonPrimitive.content)
        fun conversation(i: Int) = asked()[i]["save"]!!.jsonObject["session"]!!.jsonObject
        assertEquals(conversation(0)["id"], conversation(1)["id"])
        assertTrue("game" in conversation(0) && "game" !in conversation(1))
        val kept = conversation(0)["books"]!!.jsonArray.map { it.jsonObject["role"]!!.jsonPrimitive.content }
        assertEquals("the server refuses a book without its role", listOf("core", "add_on"), kept)
    }

    @Test fun `asked over an answer still coming, it waits and follows it`() = table {
        web.reply("/v1/answer") { slow(whole) }
        send("First?")
        until { session.shown != null }
        send("Second?")
        assertEquals("First?", ask.question?.text)
        until { web.calls("/v1/answer").size == 2 }
        answered()
        assertEquals(1, asked()[1]["history"]!!.jsonArray.size)
    }

    @Test fun `stop gives the words back and tells the server`() = table {
        web.reply("/v1/answer") { MockResponse.Builder().body(whole).throttleBody(10, 1, TimeUnit.SECONDS).build() }
        send("Can I move twice?")
        until { web.calls("/v1/answer").isNotEmpty() }
        ask.stop()
        assertEquals("Can I move twice?", ask.draft)
        assertNull(ask.question)
        until { web.calls("/v1/answer/stop").isNotEmpty() }
        assertEquals(asked().single()["save"]!!.jsonObject["id"], web.calls("/v1/answer/stop").single().body!!["id"])
        assertNull(session.shown)
        assertNull(ask.failure)
    }

    @Test fun `photos go with their question and come back with it`() = table {
        web.error("/v1/answer", 503, "busy")
        web.on("/v1/answer", whole)
        ask.add("a")
        ask.add("b")
        ask.add("a")
        send("Can I take this?")
        assertEquals("they left with the question", emptyList<String>(), ask.photos)
        answered()
        ask.retry()
        answered()
        for (sent in asked()) assertEquals(listOf("jpeg a", "jpeg b"), sent["photos"]!!.jsonArray.map { String(Base64.decode(it.jsonPrimitive.content)) })
        val shown = session.shown!!
        assertEquals(listOf("a", "b"), shown.answer.photos)
        assertEquals(listOf("a", "b"), library.library.turn(shown.id)?.photos)
        send("And this one?")
        answered()
        assertEquals("a follow-up names them", 2, asked().last()["history"]!!.jsonArray.single().jsonObject["photos"]!!.jsonArray.size)
        assertTrue("photos" !in asked().last())
    }

    @Test fun `a question taken back keeps its photos`() = table {
        web.reply("/v1/answer") { MockResponse.Builder().body(whole).throttleBody(10, 1, TimeUnit.SECONDS).build() }
        ask.add("a")
        send("Can I take this?")
        ask.stop()
        assertEquals(listOf("a"), ask.photos)
    }

    @Test fun `no more photos than a question can have`() = table {
        for (i in 1..6) ask.add("$i")
        assertEquals(listOf("1", "2", "3", "4"), ask.photos)
        ask.remove("2")
        assertEquals(listOf("1", "3", "4"), ask.photos)
    }

    @Test fun `no questions left is said, and the answer before stays`() = table {
        web.on("/v1/answer", whole)
        web.error("/v1/answer", 429, "daily_limit")
        send("First?")
        answered()
        val before = session.shown
        send("Second?")
        answered()
        assertEquals(AskModel.Failure(Question("Second?"), words(R.string.out_of_questions_for_today_back_tomorrow)), ask.failure)
        assertEquals(before, session.shown)
    }

    @Test fun `a lost connection finds the answer the server finished`() = table {
        web.reply("/v1/answer") { call ->
            val id = call.body!!["save"]!!.jsonObject["id"]!!.jsonPrimitive.content
            val session = call.body["save"]!!.jsonObject["session"]!!.jsonObject["id"]!!.jsonPrimitive.content
            // The next look at the library has it.
            web.again("/v1/library/changes", """{"sessions":[{"id":"$session","game":"root","books":[]}],"turns":[{"id":"$id","session":"$session","asked":"2027-01-02T20:00:00Z","question":"Can I?","answer":$ANSWER,"rawText":"raw","books":["law","river"]}],"revision":2}""")
            MockResponse(body = start)
        }
        web.on("/v1/rulebooks/highlights", """{"outcomes":[{"kind":"found","match":{"page":3,"rects":[{"x":0.1,"y":0.1,"w":0.2,"h":0.02}],"layout":"lines"}}]}""")
        send("Can I?")
        answered()
        assertNull(ask.failure)
        assertEquals(AnswerPhase.Done, session.shown?.answer?.phase)
        assertEquals(1, session.shown?.answer?.steps?.single()?.quotes?.single()?.rects?.size)
    }

    @Test fun `a question from before is read at once, then its quotes are found, and the next one follows it`() = table {
        val old = turn("old", "2026-12-20T20:00:00Z")
        library.add(old, Conversation("s1", "root", root.books))
        web.on("/v1/rulebooks/highlights", "{}", status = 503)
        session.open(old)
        assertEquals("Yes, twice.", session.shown?.answer?.verdict)
        assertEquals(3, session.shown!!.answer.steps.single().quotes.single().page)
        web.replace("/v1/rulebooks/highlights") { MockResponse(body = """{"outcomes":[{"kind":"found","match":{"page":3,"rects":[{"x":0.1,"y":0.1,"w":0.2,"h":0.02}],"layout":"lines"}}]}""") }
        session.open(old)
        assertEquals(1, session.shown!!.answer.steps.single().quotes.single().rects.size)
        web.on("/v1/answer", whole)
        send("And then?")
        answered()
        assertEquals(1, asked().single()["history"]!!.jsonArray.size)
        assertEquals("s1", asked().single()["save"]!!.jsonObject["session"]!!.jsonObject["id"]!!.jsonPrimitive.content)
    }

    @Test fun `with other books the next question starts afresh`() = table {
        web.on("/v1/answer", whole)
        send("First?")
        answered()
        books = listOf(law)
        send("Second?")
        answered()
        assertEquals(0, asked()[1]["history"]!!.jsonArray.size)
        assertEquals(listOf("law"), session.shown!!.books.map { it.id })
        session.startAfresh()
        assertNull(session.shown)
    }

    @Test fun `a question let go is finished by the server`() = table {
        web.reply("/v1/answer") { MockResponse.Builder().body(whole).throttleBody(10, 1, TimeUnit.SECONDS).build() }
        send("Can I move twice?")
        until { web.calls("/v1/answer").isNotEmpty() }
        ask.letGo()
        assertNull(ask.question)
        assertEquals("", ask.draft)
        delay(50)
        assertTrue(web.calls("/v1/answer/stop").isEmpty())
    }

    @Test fun `without a connection it says so at once`() = table {
        web.close()
        send("Can I?")
        answered()
        assertEquals(words(R.string.couldnt_reach_the_server_check_your_connection_and_try_again), ask.failure?.why)
    }

    @Test fun `each line comes once before any is back`() {
        val lines = WaitingLines()
        val once = List(24) { lines.next() }
        assertEquals(24, once.toSet().size)
        assertNotEquals(once.last(), lines.next())
    }
}
