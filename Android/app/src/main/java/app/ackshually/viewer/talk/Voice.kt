package app.ackshually.viewer.talk

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

interface Voice {
    /** Saying a line, or fetching it. */
    val isOn: Boolean
    fun speak(text: String)

    /** It's likely to be said soon. */
    fun prepare(text: String)
    fun stop()
}

/** Says it, and returns once it's said. Cancelled, it's quiet at once. */
fun interface Says<T> {
    suspend fun say(what: T)
}

/** Google's voice through our server, or the phone's own when a line doesn't come. */
class Speaker(
    private val server: Server,
    private val language: String,
    private val scope: CoroutineScope,
    /** A sound file. */
    private val player: Says<ByteArray>,
    private val phone: Says<String>,
) : Voice {
    override var isOn by mutableStateOf(false)
        private set
    private var speaking: Job? = null

    /** To say again, and the ones fetched ahead. Null: it didn't come. The oldest goes first. */
    private val lines = object : LinkedHashMap<String, Deferred<ByteArray?>>() {
        override fun removeEldestEntry(eldest: Map.Entry<String, Deferred<ByteArray?>>) = size > KEPT
    }

    override fun speak(text: String) {
        stop()
        isOn = true
        val job = scope.launch {
            val sound = withTimeoutOrNull(TOO_LONG) { line(text).await() }
            if (sound != null) player.say(sound) else phone.say(text)
        }
        speaking = job
        job.invokeOnCompletion { if (speaking === job) isOn = false }
    }

    override fun prepare(text: String) {
        line(text)
    }

    override fun stop() {
        speaking?.cancel()
        speaking = null
        isOn = false
    }

    private fun line(text: String): Deferred<ByteArray?> = lines[text] ?: scope.async {
        try {
            server.bytes("/v1/speech", buildJsonObject { put("text", text); put("language", language) })
        } catch (_: IOException) {
            null
        } catch (_: ServerError) {
            null
        }.also { if (it == null) lines.remove(text) }
    }.also { lines[text] = it }

    private companion object {
        /** Past this, the phone's own voice says it. */
        val TOO_LONG = 5.seconds
        const val KEPT = 8
    }
}
