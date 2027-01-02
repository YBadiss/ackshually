package app.ackshually.viewer.design

import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp

/** One of the app's icons. [name]: what it does, for TalkBack; null when words beside it say it. */
@Composable
fun Symbol(@DrawableRes id: Int, name: String?, modifier: Modifier = Modifier, tint: Color = Theme.colors.secondaryLabel, size: Dp = Theme.Size.icon) =
    Icon(painterResource(id), name, modifier.size(size), tint)

@Composable
fun Labelled(@DrawableRes icon: Int, text: String, style: TextStyle, modifier: Modifier = Modifier, color: Color = Theme.colors.secondaryLabel, iconColor: Color = color) =
    Row(modifier, Arrangement.spacedBy(Theme.spacing.s), Alignment.CenterVertically) {
        Symbol(icon, null, tint = iconColor, size = Theme.Size.smallIcon)
        Text(text, color = color, style = style)
    }

/** The one thing to do on a screen. At work it shows it, and can't be tapped again. */
@Composable
fun MainButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, isWorking: Boolean = false) =
    Button(onClick, modifier.fillMaxWidth(), enabled = enabled && !isWorking) {
        if (isWorking) CircularProgressIndicator(Modifier.size(Theme.Size.icon), strokeWidth = Theme.spacing.xxs) else Text(text)
    }

/** Rows that belong together, on a rounded card. */
@Composable
fun GroupedSection(modifier: Modifier = Modifier, title: String? = null, rows: List<@Composable () -> Unit>) =
    Column(modifier, Arrangement.spacedBy(Theme.spacing.m)) {
        if (title != null) Text(title, Modifier.semantics { heading() }, Theme.colors.secondaryLabel, style = Theme.type.sectionHeader)
        Column(Modifier.clip(RoundedCornerShape(Theme.radius.group)).background(Theme.colors.card)) {
            rows.forEachIndexed { i, row ->
                if (i > 0) HorizontalDivider(Modifier.padding(start = Theme.spacing.xl), color = Theme.colors.separator)
                row()
            }
        }
    }

/** A screen's content, at a width that reads well, in the middle of a wide one. */
@Composable
fun Page(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) =
    Box(modifier.fillMaxWidth(), Alignment.TopCenter) {
        Column(Modifier.widthIn(max = Theme.Size.pageMaxWidth).fillMaxWidth(), content = content)
    }
