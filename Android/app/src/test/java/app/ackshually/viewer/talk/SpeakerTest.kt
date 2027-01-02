package app.ackshually.viewer.talk

import app.ackshually.viewer.support.ScriptedServer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SpeakerTest {
    private val heard = mutableListOf<String>()

    private fun speaking(player: Says<ByteArray> = Says { heard += "server: ${String(it)}" }, test: suspend (ScriptedServer, Speaker) -> Unit) = runBlocking {
        val scope = CoroutineScope(coroutineContext + Job())
        ScriptedServer().use { web ->
            try {
                test(web, Speaker(web.server, "fr", scope, player, { heard += "phone: $it" }))
            } finally {
                scope.cancel()
            }
        }
    }

    private suspend fun Speaker.finish() = withTimeout(8_000) { while (isOn) delay(5) }

    @Test fun `a line said twice, or fetched ahead, is fetched once`() = speaking { web, speaker ->
        web.on("/v1/speech", "hum")
        speaker.prepare("Voyons…")
        speaker.speak("Voyons…")
        assertTrue(speaker.isOn)
        speaker.finish()
        speaker.speak("Voyons…")
        speaker.finish()
        assertEquals(listOf("server: hum", "server: hum"), heard)
        assertEquals("fr", web.calls("/v1/speech").single().body!!["language"]!!.jsonPrimitive.content)
    }

    @Test fun `without the server's voice, the phone's`() = speaking { web, speaker ->
        web.error("/v1/speech", 502, "no_voice")
        web.on("/v1/speech", "hum")
        speaker.speak("Oui.")
        speaker.finish()
        speaker.speak("Oui.")
        speaker.finish()
        assertEquals("the next time it's asked for again", listOf("phone: Oui.", "server: hum"), heard)
    }

    @Test fun `stop hushes it at once`() {
        var isPlaying = false
        speaking(player = {
            isPlaying = true
            try {
                awaitCancellation()
            } finally {
                isPlaying = false
            }
        }) { web, speaker ->
            web.on("/v1/speech", "hum")
            speaker.speak("Oui.")
            withTimeout(8_000) { while (!isPlaying) delay(5) }
            speaker.stop()
            assertFalse(speaker.isOn)
            delay(20)
            assertFalse(isPlaying)
        }
    }
}
