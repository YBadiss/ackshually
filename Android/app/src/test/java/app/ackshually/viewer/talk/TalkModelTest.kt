package app.ackshually.viewer.talk

import app.ackshually.viewer.R
import app.ackshually.viewer.answer.LiveAnswer
import app.ackshually.viewer.ask.AnswerSession
import app.ackshually.viewer.ask.AskModel
import app.ackshually.viewer.ask.Question
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.LibraryModel
import app.ackshually.viewer.reading.BookReading
import app.ackshually.viewer.support.ScriptedServer
import app.ackshually.viewer.support.root
import java.io.IOException
import java.time.Instant
import java.util.concurrent.TimeUnit
import kotlin.io.encoding.Base64
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TestTimeSource
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.yield
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Asking out loud: the button, the microphone and the voice, on a scripted server. */
class TalkModelTest {
    private class FakeEar : Ear {
        var isOn = false
        var fails = false
        var opens: CompletableDeferred<Unit>? = null
        var hears: Recording? = Recording("sound".toByteArray(), "audio/ogg")
        override val level = 0.5f

        override suspend fun start() {
            if (fails) throw IOException("In use")
            opens?.await()
            isOn = true
        }

        override suspend fun stop() = hears.also { isOn = false }
        override fun cancel() {
            isOn = false
        }
    }

    private class FakeVoice(val ear: FakeEar) : Voice {
        override var isOn = false
        val said = mutableListOf<String>()
        override fun speak(text: String) {
            assertFalse("the microphone is on", ear.isOn)
            isOn = true
            said += text
        }

        override fun prepare(text: String) {}
        override fun stop() {
            isOn = false
        }
    }

    private class Table(val web: ScriptedServer, scope: CoroutineScope) {
        val library = LibraryModel(web.server)
        val session = AnswerSession({ root }, { root.books }, { "en" }, "en", web.server, library, { ByteArray(1) }) { Instant.parse("2027-01-02T20:00:00Z") }
        val ask = AskModel(session, scope)
        val ear = FakeEar()
        val voice = FakeVoice(ear)
        val clock = TestTimeSource()
        var unread: BookReading? = null
        private val table = object : TalkTable {
            override val answer: LiveAnswer? get() = session.shown?.answer
            override val reading get() = unread
            override val readingLine = 0
            override val title = "Root"
        }
        val talk = TalkModel(ask, table, Hearing(web.server, { "Root" }, { root.books }, "en"), ear, voice, scope, { it.key() }, clock)

        suspend fun until(what: () -> Boolean) = withTimeout(8_000) { while (!what()) delay(5) }

        suspend fun tap() {
            talk.press()
            yield()
            talk.release()
            yield()
        }

        suspend fun hold() {
            talk.press()
            yield()
            clock += 400.milliseconds
        }

        suspend fun askAloud() {
            val before = web.calls("/v1/answer").size
            hold()
            talk.release()
            until { web.calls("/v1/answer").size > before }
        }

        suspend fun answered() = until { ask.question == null && !ask.isHearing }
    }

    private fun table(test: suspend Table.() -> Unit) = runBlocking {
        val web = ScriptedServer()
        val scope = CoroutineScope(coroutineContext + Job())
        web.on("/v1/rulebooks/glossary", """{"terms":["Eyrie"]}""")
        web.on("/v1/hearing", """{"text":"Can I move twice?"}""")
        web.on("/v1/answer", WHOLE)
        web.on("/v1/answer/stop", "{}")
        try {
            Table(web, scope).test()
        } finally {
            scope.cancel()
            web.close()
        }
    }

    @Test fun `hold, ask, let go - the answer is said`() = table {
        hold()
        assertEquals(TalkContent.Listening(isTapped = false), talk.content)
        until { web.calls("/v1/rulebooks/glossary").isNotEmpty() }
        delay(50)
        talk.release()
        assertTrue("it waits at once", talk.content is TalkContent.Checking)
        answered()
        assertEquals(TalkContent.Answered(Question("Can I move twice?"), "Right, twice.", isTalking = true), talk.content)
        assertEquals("the first waiting line, then the short answer", 2, voice.said.size)
        assertEquals("Right, twice.", voice.said.last())
        val heard = web.calls("/v1/hearing").single().body!!
        assertEquals("sound", String(Base64.decode(heard["audio"]!!.jsonPrimitive.content)))
        assertEquals(listOf("Root", "Eyrie"), heard["words"]!!.jsonArray.map { it.jsonPrimitive.content })
        assertEquals("true", web.calls("/v1/answer").single().body!!["aloud"]!!.jsonPrimitive.content)
    }

    @Test fun `a tap starts, another asks`() = table {
        tap()
        assertEquals(TalkContent.Listening(isTapped = true), talk.content)
        tap()
        answered()
        assertEquals("Right, twice.", voice.said.last())
    }

    @Test fun `a tap while it talks only hushes`() = table {
        askAloud()
        answered()
        tap()
        assertFalse(voice.isOn)
        assertFalse(ear.isOn)
        assertEquals(TalkContent.Answered(Question("Can I move twice?"), "Right, twice.", isTalking = false), talk.content)
    }

    @Test fun `holding it while it talks listens`() = table {
        askAloud()
        answered()
        hold()
        assertTrue(ear.isOn)
        talk.release()
        until { web.calls("/v1/answer").size == 2 }
    }

    @Test fun `a tap while it checks takes the question back`() = table {
        web.replace("/v1/answer") { slow() }
        askAloud()
        tap()
        assertEquals(TalkContent.Ready(), talk.content)
        assertEquals("said, not typed: nothing for the bar", "", ask.draft)
        until { web.calls("/v1/answer/stop").isNotEmpty() }
    }

    @Test fun `hushed while it's written down, it isn't asked`() = table {
        web.replace("/v1/hearing") { MockResponse.Builder().body("""{"text":"Can I?"}""").headersDelay(300, TimeUnit.MILLISECONDS).build() }
        hold()
        talk.release()
        until { web.calls("/v1/hearing").isNotEmpty() }
        tap()
        assertEquals(TalkContent.Ready(), talk.content)
        delay(500)
        assertEquals(0, web.calls("/v1/answer").size)
    }

    @Test fun `a question over an answer still being written waits for it`() = table {
        web.replace("/v1/answer") { slow() }
        askAloud()
        until { session.shown?.answer?.short?.isNotEmpty() == true }
        assertTrue("already said", talk.content is TalkContent.Answered)
        hold()
        talk.release()
        until { ask.next != null }
        assertEquals(1, web.calls("/v1/answer").size)
        until { web.calls("/v1/answer").size == 2 }
        assertEquals(1, web.calls("/v1/answer")[1].body!!["history"]!!.jsonArray.size)
    }

    @Test fun `nobody spoke`() = table {
        web.again("/v1/hearing", """{"text":""}""")
        hold()
        talk.release()
        until { talk.content is TalkContent.Ready }
        assertEquals(TalkContent.Ready(words(R.string.didnt_catch_that_hold_the_button_while_you_talk)), talk.content)
        assertFalse(voice.isOn)
    }

    @Test fun `in Rules the answer on its way is shown, not said`() = table {
        hold()
        talk.release()
        talk.quiet()
        answered()
        assertEquals("Right, twice.", session.shown?.answer?.short)
        assertEquals(emptyList<String>(), voice.said)
    }

    @Test fun `in Rules a recording can still be given up, or fail`() = table {
        web.replace("/v1/hearing") { MockResponse.Builder().code(503).body("{}").headersDelay(200, TimeUnit.MILLISECONDS).build() }
        hold()
        talk.release()
        talk.quiet()
        talk.stop()
        assertFalse(ask.isHearing)
        hold()
        talk.release()
        talk.quiet()
        until { talk.problem != null }
        assertEquals(words(R.string.busy_night_try_again_in_a_moment), talk.problem?.why)
        assertEquals("unsaid", emptyList<String>(), voice.said)
    }

    @Test fun `in Rules the microphone is off`() = table {
        tap()
        talk.quiet()
        assertFalse(ear.isOn)
        assertEquals(TalkContent.Ready(), talk.content)
    }

    @Test fun `why there is no answer is said, and it can be asked again`() = table {
        web.replace("/v1/answer") { MockResponse(code = 503, body = """{"error":{"code":"busy"}}""") }
        askAloud()
        answered()
        val busy = words(R.string.busy_night_try_again_in_a_moment)
        assertEquals(TalkContent.Failed(busy, Question("Can I move twice?", aloud = true)), talk.content)
        assertEquals(busy.key(), voice.said.last())
        web.again("/v1/answer", WHOLE)
        talk.retry()
        answered()
        assertEquals("Right, twice.", voice.said.last())
    }

    @Test fun `no more questions today is said when it can't be written down either`() = table {
        web.replace("/v1/hearing") { MockResponse(code = 429, body = """{"error":{"code":"daily_limit"}}""") }
        hold()
        talk.release()
        until { talk.content is TalkContent.Failed }
        assertEquals(words(R.string.out_of_questions_for_today_back_tomorrow).key(), voice.said.last())
    }

    @Test fun `another app has the microphone`() = table {
        ear.fails = true
        tap()
        assertEquals(TalkContent.Failed(words(R.string.i_cant_hear_you_is_another_app_using_the_microphone)), talk.content)
        ear.fails = false
        tap()
        assertEquals(TalkContent.Listening(isTapped = true), talk.content)
    }

    @Test fun `let go before the microphone was on, nothing is asked`() = table {
        ear.opens = CompletableDeferred()
        hold()
        talk.release()
        ear.opens?.complete(Unit)
        yield()
        assertEquals(TalkContent.Ready(), talk.content)
    }

    @Test fun `a touch taken away stops listening`() = table {
        hold()
        talk.cancelPress()
        talk.release()
        assertFalse(ear.isOn)
        assertEquals(TalkContent.Ready(), talk.content)
    }

    @Test fun `a book is read first`() = table {
        unread = BookReading.Reading(pages = 10, seconds = 60)
        tap()
        assertFalse(ear.isOn)
        assertTrue(talk.content is TalkContent.Reading)
    }

    @Test fun `one of Chess's questions is asked aloud, and said again`() = table {
        talk.send("Is stalemate a win?")
        answered()
        assertEquals("Right, twice.", voice.said.last())
        talk.toggleVoice()
        assertFalse(voice.isOn)
        talk.toggleVoice()
        assertEquals(listOf("Right, twice.", "Right, twice."), voice.said.takeLast(2))
        assertNull(ask.failure)
    }

    private companion object {
        const val ANSWER = """{"verdict":"Yes, twice.","confidence":"stated","spoken_answer":"Right, twice.","steps":[]}"""
        const val WHOLE = """{"type":"first_token"}
{"type":"verdict","text":"Yes, twice."}
{"type":"spoken_answer","text":"Right, twice."}
{"type":"completed","result":{"answer":$ANSWER,"rawText":"raw"}}
"""

        fun slow() = MockResponse.Builder().body(WHOLE).throttleBody(40, 100, TimeUnit.MILLISECONDS).build()

        fun Words.key() = when (this) {
            is Words.Text -> "text $id"
            is Words.Count -> "count $id"
            is Words.Exactly -> text
        }
    }
}
