package app.ackshually.viewer.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** One thing a ⋯ menu can do. */
class MenuChoice(val text: String, val isDestructive: Boolean = false, val onClick: () -> Unit)

/** A rulebook: its first page, its name, what it is, and a menu. */
@Composable
fun BookRow(title: String, details: List<String>, cover: @Composable () -> Unit, menu: List<MenuChoice>, modifier: Modifier = Modifier) = Row(
    modifier.fillMaxWidth().padding(start = Theme.spacing.xl, top = Theme.spacing.m, bottom = Theme.spacing.m, end = Theme.spacing.s),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    cover()
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
        Text(title, color = Theme.colors.label, style = Theme.type.row)
        details.forEach { Text(it, color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail) }
    }
    MoreMenu(title, menu)
}

/** [of]: whose it is, for TalkBack. */
@Composable
fun MoreMenu(of: String, choices: List<MenuChoice>) = Box {
    var isOpen by remember { mutableStateOf(false) }
    IconButton({ isOpen = true }) { Symbol(R.drawable.more, "${stringResource(R.string.more)}, $of", tint = Theme.colors.label) }
    ChoiceMenu(isOpen, { isOpen = false }, choices)
}

@Composable
fun ChoiceMenu(isOpen: Boolean, onClose: () -> Unit, choices: List<MenuChoice>) = DropdownMenu(isOpen, onClose) {
    choices.forEach { c -> DropdownMenuItem({ Text(c.text, color = if (c.isDestructive) Theme.colors.destructive else Color.Unspecified) }, { onClose(); c.onClick() }) }
}
