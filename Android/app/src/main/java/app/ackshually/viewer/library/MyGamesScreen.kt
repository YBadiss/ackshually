package app.ackshually.viewer.library

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxDefaults
import androidx.compose.material3.SwipeToDismissBoxState
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Labelled
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.MainButton
import app.ackshually.viewer.design.Page
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words

/** What My Games can do. */
class MyGamesActions(
    val onOpen: (Game) -> Unit = {},
    val onSettings: (Game) -> Unit = {},
    val onDelete: (Game) -> Unit = {},
    val onAdd: () -> Unit = {},
    val onRetry: () -> Unit = {},
    val onAppSettings: () -> Unit = {},
)

/** My Games (S1): the app opens here. Tap a game and ask. [cover]: of a game, drawn by whoever has the pictures. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyGamesScreen(
    games: List<Game>,
    isLoaded: Boolean,
    problem: Words?,
    cover: @Composable (Game) -> Unit,
    actions: MyGamesActions,
    notice: @Composable () -> Unit = {},
) {
    // One way to add at a time: the button, or what says there is nothing of theirs yet.
    val hasOwn = games.any { !it.isStarter }
    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text(stringResource(R.string.my_games), Modifier.semantics { heading() }, style = Theme.type.barTitle) },
                actions = { IconButton(actions.onAppSettings) { Symbol(R.drawable.settings, stringResource(R.string.settings), tint = Theme.colors.label) } },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Theme.colors.navigationBar, scrolledContainerColor = Theme.colors.navigationBar),
            )
        },
        floatingActionButton = { if (hasOwn) AddButton(actions.onAdd) },
        snackbarHost = notice,
        containerColor = Theme.colors.groupedBackground,
    ) { edges ->
        Page(Modifier.padding(edges).fillMaxSize()) {
            when {
                games.isNotEmpty() -> GameList(games, cover, actions, showsAddFirst = !hasOwn)
                problem != null -> Message(problem, actions.onRetry)
                !isLoaded -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
                else -> NoGames(actions.onAdd)
            }
        }
    }
}

@Composable
private fun AddButton(onAdd: () -> Unit) = ExtendedFloatingActionButton(onAdd, containerColor = Theme.colors.tint, contentColor = Theme.colors.onTint) {
    Labelled(R.drawable.plus, stringResource(R.string.add_a_game), Theme.type.cardCaption, color = Theme.colors.onTint)
}

@Composable
private fun GameList(games: List<Game>, cover: @Composable (Game) -> Unit, actions: MyGamesActions, showsAddFirst: Boolean) =
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = Theme.Size.underButton)) {
        items(games, key = { it.id }) { game ->
            Column(Modifier.animateItem()) {
                GameOfMine(game, { cover(game) }, actions)
                HorizontalDivider(Modifier.padding(start = Theme.spacing.xl), color = Theme.colors.separator)
            }
        }
        if (showsAddFirst) item(key = "first") { AddFirstGameRow(actions.onAdd, Modifier.animateItem()) }
    }

/** A long press: what else can be done with it. A swipe to the left deletes it, with an undo. */
@Composable
private fun GameOfMine(game: Game, cover: @Composable () -> Unit, actions: MyGamesActions) {
    var isOpen by remember { mutableStateOf(false) }
    // Not kept with the list: a game that is brought back is in its place.
    val threshold = SwipeToDismissBoxDefaults.positionalThreshold
    val swipe = remember { SwipeToDismissBoxState(SwipeToDismissBoxValue.Settled, threshold) }
    SwipeToDismissBox(
        swipe, { Box(Modifier.fillMaxSize().background(Theme.colors.destructive).padding(Theme.spacing.xl), Alignment.CenterEnd) { Symbol(R.drawable.delete, null, tint = Theme.Fixed.onCover) } },
        enableDismissFromStartToEnd = false, onDismiss = { actions.onDelete(game) },
    ) {
        GameRow(game.title, game.books.size, game.opened.takeUnless { game.isUntouchedStarter }, cover, { actions.onOpen(game) }, { isOpen = true })
        ChoiceMenu(isOpen, { isOpen = false }, listOf(
            MenuChoice(stringResource(R.string.open)) { actions.onOpen(game) },
            MenuChoice(stringResource(R.string.game_settings)) { actions.onSettings(game) },
            MenuChoice(stringResource(R.string.delete), isDestructive = true) { actions.onDelete(game) },
        ))
    }
}

/** Under Chess, when it's the only game. */
@Composable
private fun AddFirstGameRow(onAdd: () -> Unit, modifier: Modifier = Modifier) = Row(
    modifier.fillMaxWidth().clickable(onClick = onAdd).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.l),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    Box(Modifier.width(Theme.Size.coverWidth), Alignment.Center) { Symbol(R.drawable.plus, null, tint = Theme.colors.tint) }
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
        Text(stringResource(R.string.add_your_first_game), color = Theme.colors.tint, style = Theme.type.gameTitle)
        Text(stringResource(R.string.well_find_its_rules), color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)
    }
}

@Composable
private fun NoGames(onAdd: () -> Unit) = Column(
    Modifier.fillMaxSize().padding(Theme.spacing.xxl), Arrangement.spacedBy(Theme.spacing.l, Alignment.CenterVertically), Alignment.CenterHorizontally,
) {
    Text(stringResource(R.string.no_games_yet), color = Theme.colors.label, style = Theme.type.verdict)
    Text(stringResource(R.string.name_a_game_well_find_its_rules_and_read_all_of_them_so_you), color = Theme.colors.secondaryLabel, style = Theme.type.row, textAlign = TextAlign.Center)
    MainButton(stringResource(R.string.add_a_game), onAdd)
}

@Composable
private fun Message(text: Words, onRetry: () -> Unit) = Column(
    Modifier.fillMaxSize().padding(Theme.spacing.xxl), Arrangement.spacedBy(Theme.spacing.l, Alignment.CenterVertically), Alignment.CenterHorizontally,
) {
    Text(text.read(), color = Theme.colors.secondaryLabel, style = Theme.type.row, textAlign = TextAlign.Center)
    TextButton(onRetry) { Text(stringResource(R.string.try_again)) }
}

private val some = listOf(
    Game("1", "Root", added = "2026-12-01T10:00:00Z", lastOpened = "2027-01-02T10:00:00Z", books = listOf(Book("a", "Law of Root"), Book("b", "Riverfolk", BookRole.AddOn))),
    Game("2", "Ark Nova", added = "2026-12-01T10:00:00Z", lastOpened = "2026-12-20T10:00:00Z", books = listOf(Book("c", "Rules"))),
)
private val chess = Game("c4e55000-0000-4000-8000-000000000001", "Chess", added = "2026-12-01T10:00:00Z", lastOpened = "2026-12-01T10:00:00Z", books = listOf(Book("d", "Chess")))

@Composable
private fun Sample(games: List<Game>, isLoaded: Boolean = true, problem: Words? = null) = AckshuallyTheme { MyGamesScreen(games, isLoaded, problem, { GameCover(null) }, MyGamesActions()) }

@Looks
@Composable
private fun GamesPreview() = Sample(some)

@Looks
@Composable
private fun OnlyChessPreview() = Sample(listOf(chess))

@Looks
@Composable
private fun NoGamesPreview() = Sample(emptyList())

@Looks
@Composable
private fun OfflinePreview() = Sample(emptyList(), isLoaded = false, words(R.string.couldnt_load_your_games_check_your_connection_and_try_again))
