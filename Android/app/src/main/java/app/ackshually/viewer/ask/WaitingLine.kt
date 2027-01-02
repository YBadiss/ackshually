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

/** What the meeple says for as long as someone waits: a new line every 4 seconds, so it never looks stuck. */
class WaitingLine(private val scope: CoroutineScope, private val isWaiting: () -> Boolean) {
    private val lines = WaitingLines()
    var line by mutableStateOf<Words>(words(lines.upcoming))
        private set
    private var talking: Job? = null

    /** The one that comes next. */
    val upcoming: Words get() = words(lines.upcoming)
    val isOn get() = talking?.isActive == true

    /** With a new line, at once. */
    fun start() {
        line = words(lines.next())
        talking?.cancel()
        talking = scope.launch {
            while (true) {
                delay(EVERY)
                if (!isWaiting()) return@launch
                line = words(lines.next())
            }
        }
    }

    private companion object {
        val EVERY = 4.seconds
    }
}
