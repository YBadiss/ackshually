package app.ackshually.viewer.add

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.ChoiceDialog
import app.ackshually.viewer.design.ConfirmDialog
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.NameDialog
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.BookRole
import app.ackshually.viewer.library.BookRow
import app.ackshually.viewer.library.GameCover
import app.ackshually.viewer.library.MenuChoice
import app.ackshually.viewer.library.MoreMenu
import app.ackshually.viewer.library.label
import app.ackshually.viewer.library.languageChoices
import app.ackshually.viewer.library.languageLabel

/** What the review can do. Books are given by their key. */
class ReviewActions(
    val onChange: ((Batch) -> Batch) -> Unit = {},
    val onRetry: (Int) -> Unit = {},
    val onDrop: (Int) -> Unit = {},
    val onAdd: () -> Unit = {},
    val onDiscard: () -> Unit = {},
)

/** What is open over the review. */
private sealed interface Asking {
    data object Discard : Asking
    data class GameTitle(val game: NewGame) : Asking
    data class Title(val book: NewBook) : Asking
    data class Language(val book: NewBook) : Asking
    data class Place(val book: NewBook) : Asking
}

/** The PDFs someone brings, sorted by game (S14). Nothing is saved until Add. [isSuggested]: the server could sort them. */
@Composable
fun ReviewScreen(batch: Batch, isSuggested: Boolean, isAdding: Boolean, problem: Words?, cover: @Composable (NewBook) -> Unit, actions: ReviewActions) {
    var asking by remember { mutableStateOf<Asking?>(null) }
    PageScreen(
        pluralStringResource(R.plurals.add_rulebooks, batch.books.size, batch.books.size),
        onBack = { if (batch.edited) asking = Asking.Discard else actions.onDiscard() },
        actions = { TextButton(actions.onAdd, enabled = batch.canAdd && !isAdding) { Text(stringResource(R.string.add)) } },
    ) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
            if (problem != null) Note(problem.read(), color = Theme.colors.warning)
            val coming = batch.books.filter { it.stage != Stage.Placed }
            if (coming.isNotEmpty()) GroupedSection(rows = coming.map { book -> { ComingRow(book, { actions.onRetry(book.key) }, { actions.onDrop(book.key) }) } })
            batch.groups.forEach { game -> GroupOfBooks(game, batch, cover, actions) { asking = it } }
            if (batch.groups.isNotEmpty()) Note(stringResource(if (isSuggested) R.string.sorted_by_game_have_a_look_before_adding else R.string.couldnt_sort_these_the_menu_beside_each_moves_it_to_its_game))
            if (batch.leftOut.isNotEmpty()) LeftOut(batch, cover, actions) { asking = it }
        }
    }
    Dialogs(asking, batch, actions) { asking = null }
}

@Composable
private fun GroupOfBooks(game: NewGame, batch: Batch, cover: @Composable (NewBook) -> Unit, actions: ReviewActions, ask: (Asking) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
    Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.m), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(game.title, Modifier.semantics { heading() }, Theme.colors.label, style = Theme.type.gameTitle)
            Text(stringResource(if (game.isNew) R.string.new_game_badge else R.string.in_my_games), color = Theme.colors.secondaryLabel, style = Theme.type.footnote)
        }
        if (game.isNew) MoreMenu(game.title, listOf(MenuChoice(stringResource(R.string.rename_game_dots)) { ask(Asking.GameTitle(game)) }))
    }
    GroupedSection(rows = game.books.map { book -> { PlacedRow(book, batch, cover, actions, ask) } })
}

@Composable
private fun PlacedRow(book: NewBook, batch: Batch, cover: @Composable (NewBook) -> Unit, actions: ReviewActions, ask: (Asking) -> Unit) {
    val menu = listOfNotNull(
        when {
            book.role == BookRole.AddOn -> MenuChoice(stringResource(R.string.make_core)) { actions.onChange { it.setRole(book.key, BookRole.Core) } }
            !batch.isLastCore(book) -> MenuChoice(stringResource(R.string.make_add_on)) { actions.onChange { it.setRole(book.key, BookRole.AddOn) } }
            else -> null
        },
        placeChoice(book, batch, ask),
        MenuChoice(stringResource(R.string.rename_dots)) { ask(Asking.Title(book)) },
        MenuChoice(stringResource(R.string.language)) { ask(Asking.Language(book)) },
        MenuChoice(stringResource(R.string.skip)) { actions.onChange { it.move(book.key, null) } },
    )
    BookRow(book.title, listOfNotNull("${stringResource(book.role.label)} · ${languageLabel(book.language)}", book.reason), { cover(book) }, menu)
}

/** Null when there is nowhere else. */
@Composable
private fun placeChoice(book: NewBook, batch: Batch, ask: (Asking) -> Unit): MenuChoice? =
    if (batch.isAlone(book) && batch.others(book).isEmpty()) null else MenuChoice(stringResource(R.string.move_to)) { ask(Asking.Place(book)) }

@Composable
private fun LeftOut(batch: Batch, cover: @Composable (NewBook) -> Unit, actions: ReviewActions, ask: (Asking) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
    GroupedSection(title = stringResource(R.string.skipped), rows = batch.leftOut.map { book ->
        { BookRow(book.title, listOf(book.reason ?: book.file), { cover(book) }, listOfNotNull(placeChoice(book, batch, ask))) }
    })
    Note(stringResource(R.string.not_added_the_menu_beside_each_moves_it_to_a_game))
}

@Composable
private fun Dialogs(asking: Asking?, batch: Batch, actions: ReviewActions, onClose: () -> Unit) {
    when (asking) {
        null -> {}
        Asking.Discard -> ConfirmDialog(
            stringResource(R.string.discard_these_rulebooks), stringResource(R.string.your_changes_to_the_games_and_names_are_lost_and_the_copies),
            pluralStringResource(R.plurals.discard_rulebooks, batch.books.size, batch.books.size), actions.onDiscard, onClose,
        )
        is Asking.GameTitle -> NameDialog(stringResource(R.string.rename_game), asking.game.title, { name -> actions.onChange { it.renameGame(asking.game.id, name) } }, onClose)
        is Asking.Title -> NameDialog(stringResource(R.string.rename_rulebook), asking.book.title, { name -> actions.onChange { it.rename(asking.book.key, name) } }, onClose)
        is Asking.Language -> ChoiceDialog(
            stringResource(R.string.language), languageChoices(asking.book.language), asking.book.language, { languageLabel(it) },
            { code -> actions.onChange { it.setLanguage(asking.book.key, code) } }, onClose,
        )
        is Asking.Place -> {
            val others: List<GameName?> = batch.others(asking.book)
            // Null: a new game, unless it is one.
            ChoiceDialog(
                stringResource(R.string.move_to), if (batch.isAlone(asking.book)) others else others + null, GameName("", ""), { it?.title ?: stringResource(R.string.new_game) },
                { to -> actions.onChange { if (to == null) it.moveToNewGame(asking.book.key) else it.move(asking.book.key, to.id) } }, onClose,
            )
        }
    }
}

private val sorted = listOf(GameName("root", "Root")).let { games ->
    Batch(games).plus("law_of_root.pdf").plus("riverfolk.pdf").plus("azul.pdf").plus("score.pdf")
        .let { b -> b.books.fold(b) { all, book -> all.arrived(book.key, "id${book.key}", "en") } }
        .place(listOf(0, 1, 2, 3), listOf(
            Suggestion("id0", "root", "Root", BookRole.AddOn, "Law of Root"), Suggestion("id1", "root", "Root", BookRole.AddOn, "Riverfolk", "Same publisher"),
            Suggestion("id2", null, "Azul", BookRole.Core, "Azul"), Suggestion("id3", null, "", BookRole.AddOn, "Score sheet", "A score sheet", isNoRulebook = true),
        ))
}

@Looks
@Composable
private fun SortedPreview() = AckshuallyTheme { ReviewScreen(sorted, isSuggested = true, isAdding = false, null, { GameCover(null) }, ReviewActions()) }

@Looks
@Composable
private fun ComingPreview() = AckshuallyTheme {
    val batch = Batch().plus("law_of_root.pdf").plus("riverfolk.pdf").plus("notes.txt")
        .at(0, Stage.Sending(0.4f)).at(1, Stage.Sorting).at(2, Stage.Failed(words(R.string.couldnt_open_as_a_pdf, "notes.txt"), canRetry = false))
    ReviewScreen(batch, isSuggested = false, isAdding = false, null, { GameCover(null) }, ReviewActions())
}
