package app.ackshually.viewer.talk

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/**
 * Talk's round button, one place for everything a question needs: a microphone to hold or tap, asking what was said, and
 * stopping what is checked or said. [level]: the voice heard, read where it's drawn.
 */
@Composable
fun TalkButton(face: TalkFace, enabled: Boolean, level: () -> Float, actions: TalkActions, modifier: Modifier = Modifier) {
    val now by rememberUpdatedState(actions)
    var isPressed by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (isPressed) 1.08f else 1f, label = "pressed")
    val name = stringResource(
        when (face) {
            TalkFace.Microphone -> R.string.ask_out_loud
            TalkFace.Listening -> R.string.done_ask_it
            TalkFace.Stop -> R.string.stop
        },
    )
    Box(
        modifier.size(Theme.Size.talkButton)
            .semantics {
                role = Role.Button
                contentDescription = name
                // TalkBack: a tap starts, another one asks.
                if (enabled) onClick { now.press(); now.release(); true }
            }
            .pointerInput(enabled) {
                if (!enabled) return@pointerInput
                awaitEachGesture {
                    val finger = awaitFirstDown().also { it.consume() }.id
                    var wasLetGo = false
                    isPressed = true
                    now.press()
                    try {
                        // Wherever it goes meanwhile: people move while they talk.
                        while (true) {
                            val change = awaitPointerEvent().changes.firstOrNull { it.id == finger } ?: break
                            if (change.pressed) continue
                            // The system says it took the touch away by using it itself.
                            wasLetGo = !change.isConsumed
                            break
                        }
                    } finally {
                        isPressed = false
                        if (wasLetGo) now.release() else now.cancelPress()
                    }
                }
            }
            .graphicsLayer { scaleX = scale; scaleY = scale },
        Alignment.Center,
    ) {
        if (face == TalkFace.Listening) VoiceRings(level)
        Box(Modifier.size(Theme.Size.talkButton).background(Theme.Fixed.recordButton, CircleShape), Alignment.Center) {
            Crossfade(face, label = "face") {
                val icon = when (it) {
                    TalkFace.Microphone -> R.drawable.mic
                    TalkFace.Listening -> R.drawable.listening
                    TalkFace.Stop -> R.drawable.stop
                }
                Symbol(icon, null, tint = Theme.Fixed.onCover, size = Theme.Size.talkSymbol)
            }
        }
    }
}

/** Rings that grow with the voice heard. */
@Composable
private fun VoiceRings(level: () -> Float) {
    val color = Theme.Fixed.recordButton.copy(alpha = 0.3f)
    var heard by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        while (true) withFrameNanos { heard += (level() - heard) * 0.25f }
    }
    Box(
        Modifier.size(Theme.Size.talkButton).drawBehind {
            for (ring in 1..2) drawCircle(color, size.minDimension / 2 * (1 + maxOf(heard, 0.15f) * 0.3f * ring))
        },
    )
}
