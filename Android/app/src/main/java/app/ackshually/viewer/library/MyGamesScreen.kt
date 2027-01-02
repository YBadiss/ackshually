package app.ackshually.viewer.library

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Page
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words

/** My Games (S1): the app opens here. Tap a game and ask. [cover]: of a game, drawn by whoever has the pictures. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyGamesScreen(
    games: List<Game>,
    isLoaded: Boolean,
    problem: Words?,
    cover: @Composable (Game) -> Unit,
    onOpen: (Game) -> Unit,
    onRetry: () -> Unit,
    onSignOut: () -> Unit,
) = Scaffold(
    topBar = {
        CenterAlignedTopAppBar(
            title = { Text(stringResource(R.string.my_games), style = Theme.type.barTitle) },
            actions = { AccountMenu(onSignOut) },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = Theme.colors.navigationBar, scrolledContainerColor = Theme.colors.navigationBar),
        )
    },
    containerColor = Theme.colors.groupedBackground,
) { edges ->
    Page(Modifier.padding(edges).fillMaxSize()) {
        when {
            games.isNotEmpty() -> GameList(games, cover, onOpen)
            problem != null -> Message(problem, onRetry)
            !isLoaded -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
            else -> Message(words(R.string.no_games_yet), null)
        }
    }
}

@Composable
private fun GameList(games: List<Game>, cover: @Composable (Game) -> Unit, onOpen: (Game) -> Unit) = LazyColumn(Modifier.fillMaxSize()) {
    items(games, key = { it.id }) { game ->
        GameRow(game.title, game.books.size, game.opened.takeUnless { game.isUntouchedStarter }, { cover(game) }, { onOpen(game) }, Modifier.animateItem())
        HorizontalDivider(Modifier.padding(start = Theme.spacing.xl), color = Theme.colors.separator)
    }
}

@Composable
private fun Message(text: Words, onRetry: (() -> Unit)?) = Column(
    Modifier.fillMaxSize().padding(Theme.spacing.xxl),
    Arrangement.spacedBy(Theme.spacing.l, Alignment.CenterVertically),
    Alignment.CenterHorizontally,
) {
    Text(text.read(), color = Theme.colors.secondaryLabel, style = Theme.type.row, textAlign = TextAlign.Center)
    if (onRetry != null) TextButton(onRetry) { Text(stringResource(R.string.try_again)) }
}

private val some = listOf(
    Game("1", "Root", added = "2026-12-01T10:00:00Z", lastOpened = "2027-01-02T10:00:00Z", books = listOf(Book("a", "Law of Root"), Book("b", "Riverfolk", BookRole.AddOn))),
    Game("2", "Ark Nova", added = "2026-12-01T10:00:00Z", lastOpened = "2026-12-20T10:00:00Z", books = listOf(Book("c", "Rules"))),
)

@Looks
@Composable
private fun GamesPreview() = AckshuallyTheme { MyGamesScreen(some, isLoaded = true, problem = null, { GameCover(null) }, {}, {}, {}) }

@Looks
@Composable
private fun OfflinePreview() = AckshuallyTheme {
    MyGamesScreen(emptyList(), isLoaded = false, words(R.string.couldnt_load_your_games_check_your_connection_and_try_again), {}, {}, {}, {})
}
