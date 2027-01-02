package app.ackshually.viewer.add

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import app.ackshually.viewer.R
import app.ackshually.viewer.add.AddGameModel.Search
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.ActionRow
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.library.GameCover
import app.ackshually.viewer.library.languageLabel

/** Add a Game (S14): the name of the game, and the rulebooks found for it. Or the PDFs someone has. */
@Composable
fun AddGameScreen(
    isForGame: Boolean,
    name: String,
    search: Search,
    found: List<Found>,
    problem: Words?,
    /** The app's language: said only for rulebooks in another one. */
    reader: String,
    cover: @Composable (Found) -> Unit,
    onName: (String) -> Unit,
    onSearch: () -> Unit,
    onChoose: (Found) -> Unit,
    onFiles: () -> Unit,
    /** Null: no camera. */
    onScan: (() -> Unit)?,
    onBack: () -> Unit,
) = PageScreen(stringResource(if (isForGame) R.string.add_a_rulebook else R.string.add_a_game), onBack) {
    Column(Modifier.imePadding().verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
        Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
            NameField(name, onName, onSearch, startsFocused = search == Search.NotYet && name.isEmpty())
            if (problem != null) Said(problem.read(), isProblem = true)
            else if (search == Search.Done && found.isEmpty()) Said(stringResource(R.string.no_rulebook_found_try_another_spelling))
        }
        if (found.isNotEmpty() || search == Search.Running) {
            val rows = found.map<Found, @Composable () -> Unit> { book -> { FoundRow(book, reader, { cover(book) }) { onChoose(book) } } }
            GroupedSection(rows = if (search == Search.Running) rows + { Looking() } else rows)
        }
        // Not while results come in: they would push it from under a finger.
        if (search != Search.Running) {
            GroupedSection(title = stringResource(R.string.i_already_have_the_rules), rows = listOfNotNull<@Composable () -> Unit>(
                { ActionRow(R.drawable.folder, stringResource(R.string.choose_a_pdf), onFiles) },
                onScan?.let { { ActionRow(R.drawable.scan, stringResource(R.string.scan_the_pages), it) } },
            ))
        }
    }
}

@Composable
private fun Said(text: String, isProblem: Boolean = false) =
    Note(text, Modifier.semantics { liveRegion = LiveRegionMode.Polite }, if (isProblem) Theme.colors.warning else Theme.colors.secondaryLabel)

@Composable
private fun NameField(name: String, onName: (String) -> Unit, onSearch: () -> Unit, startsFocused: Boolean) {
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    fun search() {
        keyboard?.hide()
        onSearch()
    }
    OutlinedTextField(
        name, onName, Modifier.fillMaxWidth().focusRequester(focus),
        textStyle = Theme.type.field, label = { Text(stringResource(R.string.which_game)) }, singleLine = true,
        trailingIcon = { IconButton(::search, enabled = name.isNotBlank()) { Symbol(R.drawable.search, stringResource(R.string.search), tint = Theme.colors.tint) } },
        keyboardOptions = KeyboardOptions(KeyboardCapitalization.Words, imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions { search() },
    )
    LaunchedEffect(Unit) { if (startsFocused) focus.requestFocus() }
}

@Composable
private fun FoundRow(book: Found, reader: String, cover: @Composable () -> Unit, onChoose: () -> Unit) = Row(
    Modifier.fillMaxWidth().clickable(onClick = onChoose).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.l),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    cover()
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
        Text(book.title, color = Theme.colors.label, style = Theme.type.gameTitle)
        Text(pluralStringResource(R.plurals.site_and_pages, book.pages, book.site, book.pages), color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)
        if (book.language != null && book.language != reader) Text(languageLabel(book.language), color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)
    }
    Symbol(R.drawable.forward, null)
}

@Composable
private fun Looking() = Row(Modifier.fillMaxWidth().padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically) {
    CircularProgressIndicator(Modifier.size(Theme.Size.icon), strokeWidth = Theme.spacing.xxs)
    Text(stringResource(R.string.looking_for_rulebooks), color = Theme.colors.secondaryLabel, style = Theme.type.row)
}

private val some = listOf(Found("a", "Azul", "nextmovegames.com", 6, "en", 0), Found("b", "Azul : règles du jeu", "planbgames.com", 8, "fr", 1))

@Composable
private fun Sample(search: Search, found: List<Found>, name: String = "Azul") = AckshuallyTheme { AddGameScreen(false, name, search, found, null, "en", { GameCover(null) }, {}, {}, {}, {}, {}, {}) }

@Looks
@Composable
private fun StartPreview() = Sample(Search.NotYet, emptyList(), "")

@Looks
@Composable
private fun SearchingPreview() = Sample(Search.Running, some.take(1))

@Looks
@Composable
private fun FoundPreview() = Sample(Search.Done, some)

@Looks
@Composable
private fun NothingPreview() = Sample(Search.Done, emptyList())
