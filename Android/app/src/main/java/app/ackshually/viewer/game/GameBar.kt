package app.ackshually.viewer.game

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** Where the bar leads. */
class GameBarActions(val onBack: () -> Unit = {}, val onQuestions: () -> Unit = {}, val onSettings: () -> Unit = {})

/**
 * The game's name, with the add-ons in play under it, and the coloured button that goes to the other mode: a book in Talk, a
 * microphone in Rules. Before it, Your Questions and Game Settings. The name's menu: the answer that was closed, and the books when there are several.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GameBar(
    title: String,
    addOns: List<String>?,
    mode: GameMode,
    onMode: (GameMode) -> Unit,
    actions: GameBarActions,
    books: List<String> = emptyList(),
    onBook: (Int) -> Unit = {},
    onShowAnswer: (() -> Unit)? = null,
) = TopAppBar(
    title = {
        var isOpen by remember { mutableStateOf(false) }
        val hasMenu = books.isNotEmpty() || onShowAnswer != null
        Box {
            Row(Modifier.semantics(mergeDescendants = true) { heading() }.then(if (hasMenu) Modifier.clickable { isOpen = true } else Modifier), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f, fill = false)) {
                    Text(title, color = Theme.colors.label, style = Theme.type.barTitle, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (addOns != null) Playing(addOns)
                }
                if (hasMenu) Symbol(R.drawable.down, null, tint = Theme.colors.label)
            }
            DropdownMenu(isOpen, { isOpen = false }) {
                if (onShowAnswer != null) DropdownMenuItem({ Text(stringResource(R.string.show_answer)) }, { isOpen = false; onShowAnswer() })
                if (books.isNotEmpty()) {
                    if (onShowAnswer != null) HorizontalDivider()
                    DropdownMenuItem({ Text(stringResource(R.string.go_to_book), style = Theme.type.footnote) }, {}, enabled = false)
                }
                books.forEachIndexed { i, book -> DropdownMenuItem({ Text(book) }, { isOpen = false; onBook(i) }) }
            }
        }
    },
    navigationIcon = { IconButton(actions.onBack) { Symbol(R.drawable.back, stringResource(R.string.back), tint = Theme.colors.label) } },
    actions = {
        IconButton(actions.onQuestions) { Symbol(R.drawable.past, stringResource(R.string.your_questions), tint = Theme.colors.label) }
        IconButton(actions.onSettings) { Symbol(R.drawable.sliders, stringResource(R.string.game_settings), tint = Theme.colors.label) }
        FilledIconButton({ onMode(if (mode == GameMode.Talk) GameMode.Rules else GameMode.Talk) }, colors = IconButtonDefaults.filledIconButtonColors(Theme.Fixed.recordButton)) {
            if (mode == GameMode.Talk) Symbol(R.drawable.book, stringResource(R.string.read_the_rules), tint = Theme.Fixed.onCover)
            else Symbol(R.drawable.mic, stringResource(R.string.talk), tint = Theme.Fixed.onCover)
        }
    },
    // Talk's own background shows through.
    colors = (if (mode == GameMode.Talk) Color.Transparent else Theme.colors.navigationBar).let { TopAppBarDefaults.topAppBarColors(containerColor = it, scrolledContainerColor = it) },
)

@Composable
private fun Playing(addOns: List<String>) = Text(
    if (addOns.isEmpty()) stringResource(R.string.base_game_only) else stringResource(R.string.with, addOns.joinToString(", ")),
    color = Theme.colors.secondaryLabel, style = Theme.type.footnote, maxLines = 1, overflow = TextOverflow.Ellipsis,
)

@Looks
@Composable
private fun GameBarPreview() = AckshuallyTheme {
    Column {
        GameBar("Ark Nova", null, GameMode.Rules, {}, GameBarActions())
        GameBar("Root", listOf("Riverfolk", "Underworld"), GameMode.Rules, {}, GameBarActions(), listOf("Law of Root", "Riverfolk"), {}, {})
    }
}
