package app.ackshually.viewer.rulebook

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.DecayAnimationSpec
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.MutatorMutex
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.util.lerp
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.design.DesignTokens
import kotlin.math.abs

/** Where the reader is in the rulebook. Fingers, flings and jumps to a quote move the same camera; the last one wins. */
class RulebookState {
    var layout by mutableStateOf<PageLayout?>(null)
        private set
    var camera by mutableStateOf(Camera())
        private set

    /** The reader moved the page: it isn't taken back to the quote when the sheet moves. */
    private var isReading = false
    private val moves = MutatorMutex()

    /** New pages, a turned phone, or the sheet moved. What was at the top stays there. */
    fun place(new: PageLayout) {
        val scale = layout?.let { new.screen.width / it.screen.width } ?: 1f
        layout = new
        camera = new.bounded(camera.copy(at = camera.at * scale))
    }

    suspend fun drag(move: suspend (by: (center: Offset, pan: Offset, factor: Float) -> Unit) -> Unit) = moves.mutate {
        isReading = true
        move { center, pan, factor -> layout?.let { camera = it.moved(camera, center, pan, factor) } }
    }

    suspend fun fling(velocity: Offset, decay: DecayAnimationSpec<Offset>) = moves.mutate {
        val at = Animatable(camera.at, Offset.VectorConverter)
        at.animateDecay(-velocity, decay) { layout?.let { camera = it.bounded(camera.copy(at = value)) } }
    }

    /** [again]: the same quote, after the room around it changed. */
    suspend fun show(quote: Quote, again: Boolean) {
        if (again && isReading) return
        isReading = false
        move(layout?.onQuote(quote.page, quote.rects) ?: return)
    }

    suspend fun goTo(page: Int) {
        isReading = true
        move(layout?.onPage(page) ?: return)
    }

    val middlePage: Int get() = layout?.middlePage(camera) ?: 1

    /** So many pages on, or back. */
    suspend fun turn(pages: Int) = goTo((middlePage + pages).coerceIn(1, layout?.pages?.size ?: 1))

    /** From the quote to its whole page, and back. Without one, closer to what was tapped. */
    suspend fun doubleTap(at: Offset, quote: Quote?) {
        val l = layout ?: return
        val isClose = camera.zoom > 1.05f
        isReading = true
        move(
            when {
                quote != null && quote.page in l.visiblePages(camera) -> if (isClose) l.onPage(quote.page, quote.rects) else l.onQuote(quote.page, quote.rects)
                isClose -> l.moved(camera, at, Offset.Zero, 1 / camera.zoom)
                else -> l.moved(camera, at, Offset.Zero, TAP_ZOOM)
            },
        )
    }

    /** Far away, at once: the pages in between would only flash by. */
    private suspend fun move(to: Camera) = moves.mutate {
        val from = camera
        val l = layout ?: return@mutate
        if (abs(to.at.y / to.zoom - from.at.y / from.zoom) > FAR * l.screen.height) {
            camera = to
            return@mutate
        }
        val start = from.at / from.zoom
        val end = to.at / to.zoom
        animate(0f, 1f, animationSpec = tween((DesignTokens.Evidence.pdfMoveDuration * 1000).toInt())) { t, _ ->
            val zoom = lerp(from.zoom, to.zoom, t)
            camera = Camera(zoom, androidx.compose.ui.geometry.lerp(start, end, t) * zoom)
        }
    }

    private companion object {
        const val FAR = 3
        const val TAP_ZOOM = 2.5f
    }
}
