package app.ackshually.viewer.ask

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.words
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The text bar's words, and the question on its way (S3). */
class AskModel(private val session: AnswerSession, private val scope: CoroutineScope, private val lines: WaitingLines = WaitingLines()) {
    var draft by mutableStateOf("")

    /** The question being answered. */
    var question by mutableStateOf<String?>(null)
        private set

    /** What the meeple says until the verdict is here: a new line every 4 seconds, so it never looks stuck. */
    var line by mutableStateOf(words(lines.next()))
        private set

    var failure by mutableStateOf<Failure?>(null)
        private set

    data class Failure(val question: String, val why: Words)

    /** Asked over an answer still being written: it waits for the end of it, so it can follow up on it. */
    private var next: String? = null
    private var asking: Job? = null

    fun send() {
        val words = draft.trim()
        if (words.isEmpty()) return
        draft = ""
        if (question == null) ask(words) else next = words
    }

    fun retry() {
        failure?.let { ask(it.question) }
    }

    /** The question's words return to the bar. */
    fun stop() {
        val stopped = question ?: return
        asking?.cancel()
        finish()
        if (draft.isEmpty()) draft = next ?: stopped
        next = null
        scope.launch { session.stop() }
    }

    fun dismissFailure() {
        failure = null
    }

    private fun ask(q: String) {
        question = q
        failure = null
        asking = scope.launch {
            val talking = launch { talk() }
            val why = session.ask(q)
            talking.cancel()
            finish()
            val following = next
            next = null
            when {
                why == null -> following?.let(::ask)
                else -> {
                    failure = Failure(q, why)
                    if (following != null && draft.isEmpty()) draft = following
                }
            }
        }
    }

    private fun finish() {
        question = null
        asking = null
    }

    private suspend fun talk() {
        while (true) {
            line = words(lines.next())
            delay(LINE_EVERY)
        }
    }

    private companion object {
        val LINE_EVERY = 4.seconds
    }
}
