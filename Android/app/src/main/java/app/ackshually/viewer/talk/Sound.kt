package app.ackshually.viewer.talk

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager

/** Heard as loud as music, even with the phone on silent. */
internal val speech: AudioAttributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()

/** The table's music goes down while the meeple talks, and stops while it listens. */
internal class AudioFocus(context: Context, gain: Int) {
    private val manager = context.getSystemService(AudioManager::class.java)
    private val request = AudioFocusRequest.Builder(gain).setAudioAttributes(speech).build()

    fun take() {
        manager.requestAudioFocus(request)
    }

    fun give() {
        manager.abandonAudioFocusRequest(request)
    }
}
