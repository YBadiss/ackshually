package app.ackshually.viewer.talk

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.LiveAnswer
import app.ackshually.viewer.ask.AskModel
import app.ackshually.viewer.ask.Question
import app.ackshually.viewer.ask.unreachable
import app.ackshually.viewer.ask.why
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import app.ackshually.viewer.reading.BookReading
import app.ackshually.viewer.reading.details
import app.ackshually.viewer.reading.says
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeMark
import kotlin.time.TimeSource
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** What Talk needs from the open game. */
interface TalkTable {
    /** On screen, in either mode. */
    val answer: LiveAnswer?

    /** Nothing can be asked until the books are read. */
    val reading: BookReading?

    /** How many lines the meeple has said while reading. */
    val readingLine: Int
    val title: String
}

/**
 * Asking out loud (S18). Hold the button and let go to ask; a tap starts too, and another one asks. A press while it checks or
 * talks hushes it, and a tap does only that. The microphone and the voice are never on together.
 */
class TalkModel(
    private val ask: AskModel,
    private val table: TalkTable,
    private val hearing: Hearing,
    private val ear: Ear,
    private val voice: Voice,
    private val scope: CoroutineScope,
    /** In the app's language. */
    private val read: (Words) -> String,
    private val clock: TimeSource = TimeSource.Monotonic,
) {
    private enum class Mic { Off, Opening, On }

    private var mic by mutableStateOf(Mic.Off)
    private var isTapped by mutableStateOf(false)
    private var nothingHeard by mutableStateOf(false)

    /** Nothing could be heard, or written down. */
    var problem by mutableStateOf<TalkContent.Failed?>(null)
        private set

    private var pressedAt: TimeMark? = null

    /** This press hushed something: a tap does nothing more. */
    private var hasHushed = false

    /** This press ends a question that a tap started. */
    private var pressAsks = false

    /** What is heard now gets its answer out loud. */
    private var isAloud = false
    private var listening: Job? = null
    private var sending: Job? = null

    init {
        ask.say = ::say
    }

    val content: TalkContent
        get() {
            val reading = table.reading
            val failure = ask.failure
            val answer = table.answer
            return when {
                reading != null -> TalkContent.Reading(reading.says(table.readingLine), reading.details(), hasFailed = reading is BookReading.Failed)
                mic == Mic.On && !ask.isHearing -> TalkContent.Listening(isTapped)
                ask.isWaiting -> TalkContent.Checking(if (ask.isHearing) null else ask.next ?: ask.question, ask.waiting.line)
                failure != null -> TalkContent.Failed(failure.why, failure.question)
                else -> problem ?: answer?.let { TalkContent.Answered(Question(it.question, it.photos), it.short, voice.isOn, note) } ?: TalkContent.Ready(note)
            }
        }

    private val note get() = if (nothingHeard) words(R.string.didnt_catch_that_hold_the_button_while_you_talk) else null

    /** Their voice, from 0 to 1. */
    val level: Float get() = if (mic == Mic.On) ear.level else 0f

    // The button

    fun press() {
        if (pressedAt != null || table.reading != null) return
        pressedAt = clock.markNow()
        pressAsks = mic == Mic.On && !ask.isHearing
        if (pressAsks) return
        hasHushed = hush()
        listen()
    }

    fun release() {
        val held = pressedAt?.elapsedNow() ?: return
        pressedAt = null
        when {
            pressAsks -> send()
            // Let go before it was on.
            held >= TAP -> if (mic == Mic.On) send() else stopListening()
            hasHushed -> stopListening()
            else -> isTapped = true
        }
    }

    /** The system took the touch away. */
    fun cancelPress() {
        if (pressedAt == null) return
        pressedAt = null
        stopListening()
    }

    /** The phone's answer to "can this app record?" was no. */
    fun microphoneRefused() {
        hush()
        problem = TalkContent.Failed(words(R.string.allow_the_microphone_in_settings_to_ask_by_voice), isAboutMicrophone = true)
    }

    /** One of Chess's questions, tapped. */
    fun send(question: String) = askAloud { ask.ask(question, aloud = true) }

    fun retry() {
        val question = ask.failure?.question ?: return
        askAloud { ask.ask(question.copy(aloud = true)) }
    }

    /** Gives up what is being written down or asked, or why it couldn't be. */
    fun stop() {
        hush()
    }

    /** Says the short answer, or hushes it. */
    fun toggleVoice() {
        if (voice.isOn) voice.stop() else table.answer?.let { voice.speak(it.short) }
    }

    /** To Rules, or away from the app: the microphone and the voice are off. A question already asked is answered, unsaid. */
    fun quiet() {
        pressedAt = null
        isAloud = false
        ask.mute()
        voice.stop()
        if (!ask.isHearing) stopListening()
        problem = null
        nothingHeard = false
    }

    private fun askAloud(question: () -> Unit) {
        hush()
        question()
        say(ask.waiting.line)
    }

    private fun say(words: Words) = voice.speak(read(words))

    /** Stops what is said or checked; false when there was nothing. */
    private fun hush(): Boolean {
        val wasBusy = ask.isWaiting || voice.isOn
        voice.stop()
        if (ask.isHearing) {
            sending?.cancel()
            ask.isHearing = false
            stopListening()
        } else ask.takeBack()
        ask.dismissFailure()
        problem = null
        nothingHeard = false
        return wasBusy
    }

    // Listening

    private fun listen() {
        mic = Mic.Opening
        isTapped = false
        isAloud = true
        // The first words of the wait must come at once.
        voice.prepare(read(ask.waiting.upcoming))
        scope.launch { hearing.learnWords() }
        listening = scope.launch {
            try {
                ear.start()
            } catch (_: IOException) {
                mic = Mic.Off
                problem = TalkContent.Failed(words(R.string.i_cant_hear_you_is_another_app_using_the_microphone))
                return@launch
            }
            mic = Mic.On
            // A tap started it and nobody ended it.
            delay(LONGEST)
            send()
        }
    }

    private fun stopListening() {
        listening?.cancel()
        mic = Mic.Off
        ear.cancel()
    }

    private fun send() {
        if (mic != Mic.On || ask.isHearing) return
        ask.isHearing = true
        ask.waiting.start()
        sending = scope.launch {
            listening?.cancel()
            // People let go on their last word.
            delay(TAIL)
            val recording = ear.stop()
            mic = Mic.Off
            if (isAloud && recording != null) say(ask.waiting.line)
            val question = try {
                recording?.let { hearing.write(it) }
            } catch (_: IOException) {
                return@launch fail(unreachable)
            } catch (e: ServerError) {
                return@launch fail(e.why(table.title))
            }
            ask.isHearing = false
            if (question.isNullOrEmpty()) {
                voice.stop()
                nothingHeard = true
            } else ask.ask(question, isAloud)
        }
    }

    private fun fail(why: Words) {
        ask.isHearing = false
        problem = TalkContent.Failed(why)
        if (isAloud) say(why)
    }

    private companion object {
        /** A shorter press is a tap. */
        val TAP = 350.milliseconds
        val TAIL = 300.milliseconds
        val LONGEST = 45.seconds
    }
}
