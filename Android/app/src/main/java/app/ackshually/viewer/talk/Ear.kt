package app.ackshually.viewer.talk

import android.content.Context
import android.media.AudioManager
import android.media.MediaRecorder
import java.io.File
import java.io.IOException
import kotlin.math.log10
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What was said, as the server takes it. */
class Recording(val sound: ByteArray, val type: String)

interface Ear {
    /** Returns once it hears. An [IOException] when it can't. */
    suspend fun start()

    /** What was heard, and the microphone off; null for nothing. */
    suspend fun stop(): Recording?
    fun cancel()

    /** The voice now, from 0 to 1. */
    val level: Float
}

/** Records while someone asks. The recording leaves the phone's memory as soon as it's read. */
class Microphone(private val context: Context) : Ear {
    private val focus = AudioFocus(context, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
    private val file = File(context.cacheDir, "question.ogg")
    private var recorder: MediaRecorder? = null

    override val level: Float
        get() {
            val loudest = recorder?.maxAmplitude ?: return 0f
            if (loudest == 0) return 0f
            val decibels = 20 * log10(loudest / 32_767f)
            return ((decibels - QUIET) / (LOUD - QUIET)).coerceIn(0f, 1f)
        }

    override suspend fun start() {
        cancel()
        focus.take()
        val new = MediaRecorder(context)
        try {
            withContext(Dispatchers.IO) { new.record() }
            recorder = new
        } finally {
            if (recorder !== new) {
                new.release()
                focus.give()
            }
        }
    }

    private fun MediaRecorder.record() = try {
        setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION)
        setOutputFormat(MediaRecorder.OutputFormat.OGG)
        setAudioEncoder(MediaRecorder.AudioEncoder.OPUS)
        setAudioSamplingRate(48_000)
        setAudioEncodingBitRate(32_000)
        setOutputFile(file)
        prepare()
        start()
    } catch (e: RuntimeException) {
        // Another app has it, or there is none.
        throw IOException(e)
    }

    override suspend fun stop(): Recording? {
        val r = recorder ?: return null
        recorder = null
        return withContext(Dispatchers.IO) {
            try {
                r.stop()
                file.readBytes().takeIf { it.isNotEmpty() }?.let { Recording(it, "audio/ogg") }
            } catch (_: RuntimeException) {
                // Too short to hold anything.
                null
            } finally {
                r.release()
                file.delete()
                focus.give()
            }
        }
    }

    override fun cancel() {
        val r = recorder ?: return
        recorder = null
        r.release()
        file.delete()
        focus.give()
    }

    private companion object {
        /** Decibels under the loudest there is: a quiet room, and someone talking to the phone. */
        const val QUIET = -45f
        const val LOUD = -8f
    }
}
