package app.ackshually.viewer.library

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.ActionRow
import app.ackshually.viewer.design.ChoiceDialog
import app.ackshually.viewer.design.ConfirmDialog
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.NameDialog
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** What Game Settings can change. Books are given by their id. */
class GameSettingsActions(
    val onPlay: (String, Boolean) -> Unit = { _, _ -> },
    val onLanguage: (String) -> Unit = {},
    val onRole: (String, BookRole) -> Unit = { _, _ -> },
    val onRenameBook: (String, String) -> Unit = { _, _ -> },
    val onBookLanguage: (String, String) -> Unit = { _, _ -> },
    val onRemoveBook: (String) -> Unit = {},
    val onAddBook: () -> Unit = {},
    val onRename: (String) -> Unit = {},
    val onDelete: () -> Unit = {},
)

/** What is open over Game Settings. */
private sealed interface Asking {
    data object Name : Asking
    data object Language : Asking
    data object Delete : Asking
    data class BookName(val book: Book) : Asking
    data class BookLanguage(val book: Book) : Asking
}

/** Game Settings (S13): what is on the table tonight first, then the game's rulebooks, its name, and deleting it. */
@Composable
fun GameSettingsScreen(game: Game, language: String?, cover: @Composable (Book) -> Unit, actions: GameSettingsActions, onBack: () -> Unit, notice: @Composable () -> Unit = {}) {
    var asking by remember { mutableStateOf<Asking?>(null) }
    PageScreen(stringResource(R.string.game_settings), onBack, subtitle = game.title, notice = notice) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
            val addOns = game.books.filter { it.role == BookRole.AddOn }
            if (addOns.isNotEmpty()) {
                Group(stringResource(R.string.playing_with), stringResource(R.string.counts_from_your_next_question), addOns.map<Book, @Composable () -> Unit> { book ->
                    { AddOnRow(book) { actions.onPlay(book.id, it) } }
                })
            }
            if (game.languages.size > 1) {
                Group(null, stringResource(R.string.which_rulebooks_the_answers_come_from), listOf { LanguageRow(language) { asking = Asking.Language } })
            }
            val add: @Composable () -> Unit = { ActionRow(R.drawable.plus, stringResource(R.string.add_a_rulebook), actions.onAddBook) }
            Group(stringResource(R.string.rulebooks), null, game.booksByRole.map<Book, @Composable () -> Unit> { book -> { BookOfGame(game, book, cover, actions) { asking = it } } } + add)
            Group(null, null, listOf(
                { ActionRow(R.drawable.pencil, stringResource(R.string.rename_game_dots), { asking = Asking.Name }) },
                { ActionRow(R.drawable.delete, stringResource(R.string.delete_game), { asking = Asking.Delete }, Theme.colors.destructive) },
            ))
        }
    }
    Dialogs(asking, game, language, actions) { asking = null }
}

@Composable
private fun Group(title: String?, note: String?, rows: List<@Composable () -> Unit>) = Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
    GroupedSection(title = title, rows = rows)
    if (note != null) Note(note)
}

@Composable
private fun AddOnRow(book: Book, onPlay: (Boolean) -> Unit) = Row(
    Modifier.fillMaxWidth().toggleable(book.ticked, role = Role.Switch, onValueChange = onPlay).heightIn(min = Theme.Size.tapTarget).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.m),
    Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically,
) {
    Text(book.title, Modifier.weight(1f), Theme.colors.label, style = Theme.type.row)
    Switch(book.ticked, null)
}

@Composable
private fun LanguageRow(language: String?, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = Theme.Size.tapTarget).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.m),
    Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically,
) {
    Text(stringResource(R.string.language), Modifier.weight(1f), Theme.colors.label, style = Theme.type.row)
    Text(languageLabel(language), color = Theme.colors.secondaryLabel, style = Theme.type.rowValue)
    Symbol(R.drawable.down, null)
}

@Composable
private fun BookOfGame(game: Game, book: Book, cover: @Composable (Book) -> Unit, actions: GameSettingsActions, ask: (Asking) -> Unit) {
    val removal = game.removal(book)
    val menu = listOfNotNull(
        when {
            book.role == BookRole.AddOn -> MenuChoice(stringResource(R.string.make_core)) { actions.onRole(book.id, BookRole.Core) }
            !game.isLastCore(book) -> MenuChoice(stringResource(R.string.make_add_on)) { actions.onRole(book.id, BookRole.AddOn) }
            else -> null
        },
        MenuChoice(stringResource(R.string.rename_dots)) { ask(Asking.BookName(book)) },
        MenuChoice(stringResource(R.string.language)) { ask(Asking.BookLanguage(book)) },
        when (removal) {
            Removal.None -> null
            Removal.Undoable -> MenuChoice(stringResource(R.string.remove), isDestructive = true) { actions.onRemoveBook(book.id) }
            Removal.DeletesGame -> MenuChoice(stringResource(R.string.remove), isDestructive = true) { ask(Asking.Delete) }
        },
    )
    val details = listOfNotNull(stringResource(book.role.label), book.language?.let { languageLabel(it) })
    BookRow(book.title, listOf(details.joinToString(" · ")), { cover(book) }, menu)
}

val BookRole.label: Int get() = if (this == BookRole.Core) R.string.core else R.string.add_on

@Composable
private fun Dialogs(asking: Asking?, game: Game, language: String?, actions: GameSettingsActions, onClose: () -> Unit) {
    when (asking) {
        null -> {}
        Asking.Name -> NameDialog(stringResource(R.string.rename_game), game.title, actions.onRename, onClose)
        Asking.Language -> ChoiceDialog(stringResource(R.string.language), game.languages, language, { languageLabel(it) }, actions.onLanguage, onClose)
        Asking.Delete -> ConfirmDialog(
            stringResource(R.string.delete_question, game.title), stringResource(R.string.its_rulebooks_and_your_questions_go_too),
            stringResource(R.string.delete_game), actions.onDelete, onClose,
        )
        is Asking.BookName -> NameDialog(stringResource(R.string.rename_rulebook), asking.book.title, { actions.onRenameBook(asking.book.id, it) }, onClose)
        is Asking.BookLanguage -> ChoiceDialog(
            stringResource(R.string.language), languageChoices(asking.book.language), asking.book.language, { languageLabel(it) }, { actions.onBookLanguage(asking.book.id, it) }, onClose,
        )
    }
}

private val some = Game(
    "1", "Root", added = "2026-12-01T10:00:00Z", lastOpened = "2027-01-02T10:00:00Z",
    books = listOf(Book("a", "Law of Root", language = "en"), Book("b", "Loi de Root", language = "fr"), Book("c", "Riverfolk", BookRole.AddOn, language = "en"), Book("d", "Underworld", BookRole.AddOn, ticked = false)),
)

@Looks
@Composable
private fun SettingsPreview() = AckshuallyTheme { GameSettingsScreen(some, "en", { GameCover(null) }, GameSettingsActions(), {}) }

@Looks
@Composable
private fun OneBookPreview() = AckshuallyTheme { GameSettingsScreen(some.copy(books = some.books.take(1)), "en", { GameCover(null) }, GameSettingsActions(), {}) }
