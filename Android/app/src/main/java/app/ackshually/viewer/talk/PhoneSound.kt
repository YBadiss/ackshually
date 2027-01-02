package app.ackshually.viewer.talk

import android.content.Context
import android.media.AudioManager
import android.media.MediaDataSource
import android.media.MediaPlayer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import kotlin.coroutines.resume
import kotlinx.coroutines.CancellableContinuation
import kotlinx.coroutines.suspendCancellableCoroutine

/** Plays a sound file. */
class SoundPlayer(context: Context) : Says<ByteArray> {
    private val focus = AudioFocus(context, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)

    override suspend fun say(what: ByteArray) {
        val player = MediaPlayer()
        focus.take()
        try {
            suspendCancellableCoroutine { end ->
                player.setAudioAttributes(speech)
                player.setDataSource(Bytes(what))
                player.setOnPreparedListener { if (end.isActive) it.start() }
                player.setOnCompletionListener { end.finish() }
                player.setOnErrorListener { _, _, _ -> end.finish(); true }
                player.prepareAsync()
            }
        } finally {
            player.release()
            focus.give()
        }
    }

    private class Bytes(private val all: ByteArray) : MediaDataSource() {
        override fun getSize() = all.size.toLong()
        override fun close() {}
        override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int {
            if (position >= all.size) return -1
            val count = minOf(size, all.size - position.toInt())
            all.copyInto(buffer, offset, position.toInt(), position.toInt() + count)
            return count
        }
    }
}

/** The phone's own voice. Quiet on a phone that has none. */
class PhoneVoice(private val context: Context, language: String) : Says<String> {
    private val locale: Locale = if (language == "fr") Locale.FRANCE else Locale.US
    private val focus = AudioFocus(context, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)

    override suspend fun say(what: String) {
        var voice: TextToSpeech? = null
        focus.take()
        try {
            val status = suspendCancellableCoroutine { ready -> voice = TextToSpeech(context) { if (ready.isActive) ready.resume(it) } }
            val ready = voice?.takeIf { status == TextToSpeech.SUCCESS } ?: return
            ready.language = locale
            ready.setAudioAttributes(speech)
            suspendCancellableCoroutine { end ->
                ready.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String?) {}
                    override fun onDone(id: String?) = end.finish()
                    @Deprecated("Deprecated in Java") override fun onError(id: String?) = end.finish()
                    override fun onError(id: String?, code: Int) = end.finish()
                })
                if (ready.speak(what, TextToSpeech.QUEUE_FLUSH, null, "line") != TextToSpeech.SUCCESS) end.finish()
            }
        } finally {
            voice?.shutdown()
            focus.give()
        }
    }
}

private fun CancellableContinuation<Unit>.finish() {
    if (isActive) resume(Unit)
}
