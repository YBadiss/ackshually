package app.ackshually.viewer.rulebook

import androidx.compose.animation.splineBasedDecay
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.changedToUpIgnoreConsumed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.input.pointer.util.addPointerInputChange
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.toSize
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Theme
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/**
 * The rulebooks, page under page: drag, fling, pinch, and double-tap between the quote and its whole page. [covered]: the
 * height at the bottom that the answer and the text bar hide; a quote is shown above it.
 */
@Composable
fun RulebookView(pictures: PagePictures, state: RulebookState, quote: Quote?, covered: Float, modifier: Modifier = Modifier) {
    val gap = with(LocalDensity.current) { Theme.Size.pageGap.toPx() }
    var screen by remember { mutableStateOf(Size.Zero) }
    val layout = remember(pictures, screen, covered) { if (screen.width > 0) PageLayout(pictures.shelf.pages, screen, covered, gap) else null }
    SideEffect { if (layout != null && layout != state.layout) state.place(layout) }

    FollowQuote(state, quote, layout)
    LoadPictures(state, pictures)

    val colors = Theme.colors
    val page = bookPage(pictures.shelf, state)
    val next = stringResource(R.string.next_page)
    val previous = stringResource(R.string.previous_page)
    val shown by rememberUpdatedState(quote)
    val scope = rememberCoroutineScope()
    val decay = splineBasedDecay<Offset>(LocalDensity.current)
    Canvas(
        modifier.fillMaxSize().clipToBounds().onSizeChanged { screen = it.toSize() }
            .semantics {
                contentDescription = page
                liveRegion = LiveRegionMode.Polite
                // For TalkBack. Not as something that scrolls: it would turn every page on its way to the answer.
                customActions = listOf(
                    CustomAccessibilityAction(next) { scope.launch { state.turn(1) }; true },
                    CustomAccessibilityAction(previous) { scope.launch { state.turn(-1) }; true },
                )
            }
            .pointerInput(state) { detectTapGestures(onDoubleTap = { at -> scope.launch { state.doubleTap(at, shown) } }) }
            .pointerInput(state) { movePages(state, scope) { velocity -> state.fling(velocity, decay) } },
    ) {
        val l = state.layout ?: return@Canvas
        for (p in l.visiblePages(state.camera)) {
            val frame = l.frame(p, state.camera)
            drawPage(pictures, p, frame)
            if (p == shown?.page) spotlight(shown!!.rects, frame, pointSize = frame.width / l.pages[p - 1].width, dim = colors.spotlightDim, outline = colors.highlightOutline)
        }
    }
}

private fun DrawScope.drawPage(pictures: PagePictures, page: Int, frame: Rect) {
    drawRect(Color.White, frame.topLeft, frame.size)
    pictures.of(page)?.let { draw(it, frame) }
    pictures.detail(page)?.let {
        draw(it.picture, Rect(frame.left + it.part.left * frame.width, frame.top + it.part.top * frame.height, frame.left + it.part.right * frame.width, frame.top + it.part.bottom * frame.height))
    }
}

private fun DrawScope.draw(picture: ImageBitmap, at: Rect) = drawImage(
    picture,
    dstOffset = IntOffset(at.left.roundToInt(), at.top.roundToInt()),
    dstSize = IntSize(at.width.roundToInt(), at.height.roundToInt()),
    filterQuality = FilterQuality.Medium,
)

/** To each new quote; and to the same one again once the sheet has stopped moving. */
@Composable
private fun FollowQuote(state: RulebookState, quote: Quote?, layout: PageLayout?) {
    var last by remember(state) { mutableStateOf<Quote?>(null) }
    LaunchedEffect(quote, layout) {
        if (quote == null || layout == null) return@LaunchedEffect
        val again = quote == last
        if (again) delay(SETTLE)
        last = quote
        state.show(quote, again)
    }
}

@Composable
private fun LoadPictures(state: RulebookState, pictures: PagePictures) {
    LaunchedEffect(state, pictures) {
        launch { snapshotFlow { state.layout?.visiblePages(state.camera) }.collectLatest { if (it != null) pictures.near(it) } }
        launch {
            snapshotFlow { state.layout?.let { it.visiblePages(state.camera) to it.screen.width.toInt() } }.collectLatest {
                if (it == null) return@collectLatest
                delay(SETTLE / 4)
                pictures.sharpen(it.first, it.second)
            }
        }
        launch {
            snapshotFlow { state.layout?.let { it to state.camera } }.collectLatest {
                if (it == null) return@collectLatest
                delay(SETTLE)
                pictures.detail(it.first, it.second)
            }
        }
    }
}

/** Milliseconds without a move before the work a move would undo. */
private const val SETTLE = 160L

/** One finger drags and flings, two also pinch. */
private suspend fun PointerInputScope.movePages(state: RulebookState, scope: CoroutineScope, fling: suspend (Offset) -> Unit) = awaitEachGesture {
    awaitFirstDown(requireUnconsumed = false)
    // The finger stops a fling, and moves the page from then on.
    val moves = Channel<Triple<Offset, Offset, Float>>(Channel.UNLIMITED)
    val dragging = scope.launch { state.drag { by -> for ((center, pan, factor) in moves) by(center, pan, factor) } }
    val tracker = VelocityTracker()
    var pinched = false
    var moved = Offset.Zero
    var isMoving = false
    do {
        val event = awaitPointerEvent()
        val fingers = event.changes.count { it.pressed }
        pinched = pinched || fingers > 1
        val pan = event.calculatePan()
        val factor = event.calculateZoom()
        moved += pan
        isMoving = isMoving || pinched || moved.getDistance() > viewConfiguration.touchSlop
        if (isMoving && fingers > 0) {
            moves.trySend(Triple(event.calculateCentroid(useCurrent = false), pan, factor))
            event.changes.forEach { if (it.positionChanged()) it.consume() }
        }
        event.changes.firstOrNull()?.let { if (!it.changedToUpIgnoreConsumed()) tracker.addPointerInputChange(it) }
    } while (event.changes.any { it.pressed })
    moves.close()
    if (isMoving && !pinched) {
        val v = tracker.calculateVelocity()
        scope.launch {
            dragging.join()
            fling(Offset(v.x, v.y))
        }
    }
}
