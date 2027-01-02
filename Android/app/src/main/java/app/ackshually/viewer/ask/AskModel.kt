package app.ackshually.viewer.ask

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.photo.PhotoFiles
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

/** The next question, typed or asked out loud, and the one on its way: one conversation for Talk and Rules (S3, S18). */
class AskModel(private val session: AnswerSession, private val scope: CoroutineScope) {
    var draft by mutableStateOf("")

    /** They go with the next question, from either mode. */
    var photos by mutableStateOf<List<String>>(emptyList())
        private set

    /** The question being answered, until its answer is whole. */
    var question by mutableStateOf<Question?>(null)
        private set

    /** Its short answer is here. */
    private var isAnswered by mutableStateOf(false)

    /** Asked over an answer still being written: it waits for the end of it, so it can follow up on it. */
    var next by mutableStateOf<Question?>(null)
        private set

    /** Talk's recording is being written down: a question is coming. */
    var isHearing by mutableStateOf(false)

    var failure by mutableStateOf<Failure?>(null)
        private set

    data class Failure(val question: Question, val why: Words)

    val waiting = WaitingLine(scope) { isHearing || question != null }
    private var asking: Job? = null

    /** For a question asked out loud: its short answer, or why there is none. */
    var say: (Words) -> Unit = {}

    /** Nothing to read in Talk yet. */
    val isWaiting get() = isHearing || next != null || (question != null && !isAnswered)

    /** What is typed. */
    fun send() {
        val words = draft.trim()
        if (words.isEmpty()) return
        draft = ""
        ask(words, aloud = false)
    }

    fun ask(words: String, aloud: Boolean) {
        ask(Question(words, photos, aloud))
        photos = emptyList()
    }

    fun retry(aloud: Boolean = false) {
        failure?.let { ask(it.question.copy(aloud = aloud)) }
    }

    /** The question, or the one waiting behind it, is taken back: typed words return to the bar. */
    fun stop() {
        val taken = next ?: question ?: return
        asking?.cancel()
        finish()
        next = null
        giveBack(taken)
        scope.launch { session.stop() }
    }

    /** The screen is for something else now: the server finishes the question and keeps it. One waiting behind it goes back. */
    fun letGo() {
        asking?.cancel()
        next?.let(::giveBack)
        next = null
        finish()
        failure = null
        session.letGo()
    }

    /** Only what has no short answer yet. One already shown is still written to the end, so the next question can follow it. */
    fun takeBack() {
        val behind = next
        when {
            behind != null -> {
                next = null
                giveBack(behind)
            }
            question != null && !isAnswered -> stop()
        }
    }

    /** Nothing more is said: the answer on its way is only shown. */
    fun mute() {
        question = question?.copy(aloud = false)
        next = next?.copy(aloud = false)
    }

    fun dismissFailure() {
        failure = null
    }

    fun add(photo: String) {
        if (photo !in photos) photos = (photos + photo).take(PhotoFiles.MOST)
    }

    fun remove(photo: String) {
        photos = photos - photo
    }

    fun ask(q: Question) {
        failure = null
        if (question == null) start(q) else next = q
    }

    private fun start(q: Question) {
        question = q
        isAnswered = false
        if (!waiting.isOn) waiting.start()
        asking = scope.launch {
            val why = session.ask(q) { short ->
                isAnswered = true
                if (question?.aloud == true) say(Words.Exactly(short))
            }
            // It may have been muted since.
            val asked = question ?: q
            val following = next
            finish()
            next = null
            when {
                following != null && (why == null || following.aloud) -> start(following)
                why != null -> {
                    failure = Failure(asked, why)
                    following?.let(::giveBack)
                    if (asked.aloud) say(why)
                }
            }
        }
    }

    private fun giveBack(q: Question) {
        if (!q.aloud && draft.isEmpty()) draft = q.text
        if (photos.isEmpty()) photos = q.photos
    }

    private fun finish() {
        question = null
        asking = null
    }
}
