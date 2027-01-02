package app.ackshually.viewer.talk

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Path
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Theme

/** What the meeple says, its tail pointing at it: below, or beside it in landscape. Light even in the dark: so is what's behind it dark. */
@Composable
fun SpeechBubble(modifier: Modifier = Modifier, isBeside: Boolean = false, content: @Composable () -> Unit) = AckshuallyTheme(dark = false) {
    val color = Theme.colors.sheet
    val tail = Theme.spacing.l
    Box(
        modifier.drawBehind {
            val t = tail.toPx()
            drawPath(
                Path().apply {
                    if (isBeside) {
                        moveTo(size.width - 1, center.y - t); lineTo(size.width + t, center.y); lineTo(size.width - 1, center.y + t)
                    } else {
                        moveTo(center.x - t, size.height - 1); lineTo(center.x, size.height + t); lineTo(center.x + t, size.height - 1)
                    }
                    close()
                },
                color,
            )
        }.background(color, RoundedCornerShape(Theme.radius.group)).padding(Theme.spacing.xl),
    ) { content() }
}
