package app.ackshually.viewer.server

import app.ackshually.viewer.support.ScriptedServer
import java.io.File
import java.nio.file.Files
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class ServerTest {
    private val web = ScriptedServer()

    @After fun close() = web.close()

    @Test fun `several calls share one session`() = runBlocking {
        web.on("/v1/account", "{}")
        coroutineScope { List(5) { async { web.server.get("/v1/account") } }.awaitAll() }
        assertEquals(1, web.calls("/v1/auth/refresh").size)
        assertTrue(web.calls("/v1/account").all { it.token == "Bearer hour" })
    }

    @Test fun `a session the server lost is replaced once`() = runBlocking {
        web.error("/v1/account", 401, "unauthorized")
        web.on("/v1/account", """{"id":"me"}""")
        assertEquals(1, web.server.get("/v1/account").size)
        assertEquals(2, web.calls("/v1/auth/refresh").size)
    }

    @Test fun `a sign-in that ended is told, and the call fails`() {
        val ended = ScriptedServer(refresh = null)
        var told = 0
        ended.sessions.onSignedOut = { told++ }
        ended.error("/v1/auth/refresh", 401, "signed_out")
        assertThrows(SignedOut::class.java) { runBlocking { ended.server.get("/v1/account") } }
        ended.close()
        assertEquals(1, told)
    }

    @Test fun `an error has its code, and nothing said is fine`() = runBlocking {
        web.error("/v1/answer", 429, "daily_limit")
        web.on("/v1/rulebooks/law/read", "", 204)
        val e = assertThrows(ServerError::class.java) { runBlocking { web.server.post("/v1/answer", JsonObject(emptyMap())) } }
        assertEquals("daily_limit", e.code)
        assertEquals(0, web.server.post("/v1/rulebooks/law/read", JsonObject(emptyMap())).size)
    }

    @Test fun `lines come one by one`() = runBlocking {
        web.on("/v1/answer", "{\"type\":\"first_token\"}\n\n{\"type\":\"verdict\",\"text\":\"Yes.\"}\n")
        assertEquals(listOf(AnswerEvent.FirstToken, AnswerEvent.Verdict("Yes.")), web.server.lines("/v1/answer", JsonObject(emptyMap())).toList().map(::answerEvent))
    }

    @Test fun `a file is kept whole or not at all`() = runBlocking {
        val folder = Files.createTempDirectory("books").toFile()
        web.on("/v1/rulebooks/law/pdf", "%PDF")
        web.server.download("/v1/rulebooks/law/pdf", File(folder, "law/book.pdf"))
        assertEquals("%PDF", File(folder, "law/book.pdf").readText())
        runCatching { web.server.download("/v1/rulebooks/none/pdf", File(folder, "none/book.pdf")) }
        assertFalse(File(folder, "none/book.pdf").exists())
        folder.deleteRecursively()
        Unit
    }
}
