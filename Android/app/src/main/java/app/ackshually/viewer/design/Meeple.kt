package app.ackshually.viewer.design

import android.provider.Settings
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Matrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import app.ackshually.viewer.R
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/** What the meeple is up to: it leans in to listen, turns the pages of a little rulebook, or bounces as it talks. */
enum class MeepleMood { Calm, Listening, Reading, Talking }

/** The meeple. Still when animations are off in the phone's settings. */
@Composable
fun Meeple(modifier: Modifier = Modifier, mood: MeepleMood = MeepleMood.Calm) {
    val moves = movesAllowed()
    val reads = mood == MeepleMood.Reading
    val time by if (moves && (reads || mood == MeepleMood.Talking)) movingTime() else remember { mutableFloatStateOf(0f) }
    val lean by animateFloatAsState(if (mood == MeepleMood.Listening && moves) LEAN else 0f, spring(Spring.DampingRatioMediumBouncy), label = "lean")
    Box(
        modifier.aspectRatio(1f)
            // To the left, its feet where they are.
            .drawWithContent { withTransform({ transform(Matrix().apply { this[1, 0] = lean; this[3, 0] = -lean * size.height }) }) { this@drawWithContent.drawContent() } }
            .graphicsLayer {
                transformOrigin = TransformOrigin(0.5f, 1f)
                if (reads) rotationZ = sin(time / SWAY * 2 * PI.toFloat()) * 1.2f
                if (mood == MeepleMood.Talking) scaleY = 1 + abs(sin(time / SWAY * BOUNCES * PI.toFloat())) * 0.05f
            },
    ) {
        Image(painterResource(R.drawable.meeple), contentDescription = null, Modifier.fillMaxSize())
        if (reads) Canvas(Modifier.fillMaxSize()) { scale(size.width / SIDE, Offset.Zero) { book((time % LOOP) / LOOP) } }
    }
}

@Composable
private fun movesAllowed(): Boolean {
    if (LocalInspectionMode.current) return false
    val resolver = LocalContext.current.contentResolver
    return remember { Settings.Global.getFloat(resolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0 }
}

/** Seconds: two loops of the page are one sway. */
@Composable
private fun movingTime() = rememberInfiniteTransition(label = "moving").animateFloat(
    initialValue = 0f,
    targetValue = SWAY,
    animationSpec = infiniteRepeatable(tween((SWAY * 1000).toInt(), easing = LinearEasing)),
    label = "time",
)

// The little book: the iPhone's drawing and numbers (`MeepleBook.swift`), in the picture's own 512-point square.
private const val SIDE = 512f
private const val LOOP = 1.3f
private const val SWAY = 2 * LOOP

/** While it talks, in one sway. */
private const val BOUNCES = 7
private const val LEAN = 0.14f

/** The page turns in the first part of the loop, then rests. */
private const val TURNING = 0.58f

private val spine = Offset(256f, 338f)
private val ink = Stroke(width = 13f, cap = StrokeCap.Round, join = StrokeJoin.Round)
private val lineInk = Stroke(width = 9f, cap = StrokeCap.Round, join = StrokeJoin.Round)

private val cover = Path().apply {
    moveTo(66f, 326f); lineTo(446f, 326f); lineTo(460f, 494f); lineTo(52f, 494f); close()
}
private val paper = Path().apply {
    moveTo(spine.x, spine.y)
    cubicTo(300f, 312f, 370f, 308f, 422f, 316f)
    lineTo(434f, 470f)
    cubicTo(376f, 462f, 304f, 466f, 256f, 486f)
    close()
}
private val lines = Path().apply {
    moveTo(290f, 362f); cubicTo(324f, 350f, 360f, 347f, 394f, 349f)
    moveTo(291f, 394f); cubicTo(326f, 383f, 364f, 380f, 398f, 382f)
    moveTo(292f, 426f); cubicTo(318f, 418f, 340f, 415f, 364f, 415f)
}

/** [loop]: how far in it, from 0 to 1. */
private fun DrawScope.book(loop: Float) {
    filled(cover, Theme.Fixed.bookCover)
    page(angle = PI.toFloat())
    page(angle = 0f)
    val t = (loop / TURNING).coerceAtMost(1f)
    page(angle = t * t * (3 - 2 * t) * PI.toFloat())
    drawLine(Theme.Fixed.bookInk, spine, Offset(256f, 486f), ink.width, StrokeCap.Round)
}

/** On the right at 0, on the left at π, and as if seen from above the table in between. */
private fun DrawScope.page(angle: Float) = withTransform({
    translate(spine.x, spine.y)
    transform(Matrix().apply { this[0, 0] = cos(angle); this[0, 1] = -0.5f * sin(angle) })
    translate(-spine.x, -spine.y)
}) {
    filled(paper, Theme.Fixed.bookPaper)
    drawPath(lines, Theme.Fixed.bookInk, alpha = 0.35f, style = lineInk)
}

private fun DrawScope.filled(path: Path, color: Color) {
    drawPath(path, color)
    drawPath(path, Theme.Fixed.bookInk, style = ink)
}

@Preview
@Composable
private fun MeeplePreview() = AckshuallyTheme {
    Row {
        MeepleMood.entries.forEach { Meeple(Modifier.width(Theme.Size.meeple), it) }
    }
}
