package app.ackshually.viewer.design

import androidx.annotation.DrawableRes
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role

/** A row that does one thing. */
@Composable
fun ActionRow(@DrawableRes icon: Int, text: String, onClick: () -> Unit, color: Color = Theme.colors.tint) = Row(
    Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick).heightIn(min = Theme.Size.tapTarget).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.m),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    Symbol(icon, null, tint = color)
    Text(text, color = color, style = Theme.type.row)
}

/** Under a group of rows: what they do. */
@Composable
fun Note(text: String, modifier: Modifier = Modifier, color: Color = Theme.colors.secondaryLabel) =
    Text(text, modifier.padding(horizontal = Theme.spacing.xl), color, style = Theme.type.footnote)
