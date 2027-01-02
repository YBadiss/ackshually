package app.ackshually.viewer.talk

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Constraints
import app.ackshually.viewer.R
import app.ackshually.viewer.ask.Question
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Meeple
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.words
import app.ackshually.viewer.photo.PhotoActions

class TalkActions(
    val press: () -> Unit = {},
    val release: () -> Unit = {},
    val cancelPress: () -> Unit = {},
    /** One of Chess's questions. */
    val send: (String) -> Unit = {},
    val retry: () -> Unit = {},
    val toggleVoice: () -> Unit = {},
    val openSettings: () -> Unit = {},
)

/**
 * Talk (S18): the meeple and what it says, above the microphone. Dark in both appearances, in the colour of the game's cover
 * ([tint]), so it doesn't light up the table. In landscape the three are side by side.
 */
@Composable
fun TalkView(
    content: TalkContent,
    photos: List<String>,
    suggestions: List<String>,
    tint: Color?,
    level: () -> Float,
    actions: TalkActions,
    photoActions: PhotoActions,
    topBar: @Composable () -> Unit = {},
) = AckshuallyTheme(dark = true) {
    val color by animateColorAsState(tint ?: Theme.colors.heroFallback, label = "backdrop")
    Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(lerp(color, Color.Black, 0.3f), lerp(color, Color.Black, 0.8f))))) {
        topBar()
        BoxWithConstraints(Modifier.weight(1f).safeDrawingPadding().padding(horizontal = Theme.spacing.xl)) {
            val meeple = @Composable { Meeple(Modifier.fillMaxSize(), content.mood) }
            if (maxWidth > maxHeight) {
                Row(Modifier.fillMaxSize().padding(vertical = Theme.spacing.s), Arrangement.spacedBy(Theme.spacing.xxl), Alignment.CenterVertically) {
                    Box(Modifier.weight(1f), Alignment.Center) {
                        SpeechBubble(Modifier.widthIn(max = Theme.Size.bubbleMaxWidth), isBeside = true) { TalkMessage(content, suggestions, actions) }
                    }
                    Box(Modifier.width(this@BoxWithConstraints.maxWidth / 5), Alignment.Center) { meeple() }
                    TalkBar(content, photos, level, actions, photoActions, isVertical = true)
                }
            } else {
                Column(Modifier.fillMaxSize().padding(bottom = Theme.spacing.l), Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterHorizontally) {
                    Stage(
                        Modifier.weight(1f).widthIn(max = Theme.Size.bubbleMaxWidth),
                        bubble = { SpeechBubble { TalkMessage(content, suggestions, actions) } },
                        meeple = meeple,
                    )
                    TalkBar(content, photos, level, actions, photoActions)
                }
            }
        }
    }
}

/** The bubble takes the height it needs, and the meeple what is left: between a fifth and a half of it all. */
@Composable
private fun Stage(modifier: Modifier, bubble: @Composable () -> Unit, meeple: @Composable () -> Unit) {
    val gap = Theme.spacing.xl
    var wanted by remember { mutableIntStateOf(0) }
    // It shrinks and grows smoothly as the words change; the bubble follows it.
    val side by animateIntAsState(wanted, label = "meeple")
    Layout(listOf(bubble, meeple), modifier) { (bubbles, meeples), room ->
        val width = room.maxWidth
        val height = room.maxHeight
        val said = bubbles.single().measure(Constraints(minWidth = width, maxWidth = width, maxHeight = (height * 4 / 5 - gap.roundToPx()).coerceAtLeast(0)))
        val left = minOf(height - said.height - gap.roundToPx(), height / 2, width).coerceAtLeast(0)
        val isFirst = wanted == 0
        wanted = left
        val figure = (if (isFirst) left else minOf(side, left)).let { meeples.single().measure(Constraints.fixed(it, it)) }
        layout(width, height) {
            figure.place((width - figure.width) / 2, height - figure.height)
            said.place(0, height - figure.height - gap.roundToPx() - said.height)
        }
    }
}

@Composable
private fun Example(content: TalkContent, suggestions: List<String> = emptyList()) = TalkView(content, emptyList(), suggestions, null, { 0.5f }, TalkActions(), PhotoActions())

private val castle = Question("Can I castle out of check?")
private val castleAnswer = "No. Your king can't castle while it's in check, and it can't pass through check either."

@Looks
@Composable
private fun ReadyPreview() = Example(TalkContent.Ready(), listOf("Can I castle out of check?", "Is stalemate a win?"))

@Preview
@Composable
private fun ListeningPreview() = Example(TalkContent.Listening(isTapped = false))

@Preview
@Composable
private fun CheckingPreview() = Example(TalkContent.Checking(castle, words(R.string.flipping_through_the_rulebook)))

@Looks
@Composable
private fun AnsweredPreview() = Example(TalkContent.Answered(castle, castleAnswer, isTalking = true))

@Preview(widthDp = 800, heightDp = 360)
@Composable
private fun LandscapePreview() = Example(TalkContent.Answered(castle, List(4) { castleAnswer }.joinToString(" "), isTalking = false))

@Preview
@Composable
private fun FailedPreview() = Example(TalkContent.Failed(words(R.string.busy_night_try_again_in_a_moment), castle))

@Preview
@Composable
private fun ReadingPreview() = Example(TalkContent.Reading(words(R.string.let_me_read_the_rules_first), listOf(words(R.string.about_a_minute_left))))
