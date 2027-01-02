package app.ackshually.viewer.app

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.platform.LocalDensity
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import app.ackshually.viewer.account.SignInActions
import app.ackshually.viewer.account.SignInScreen
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.game.GameScreen
import app.ackshually.viewer.library.Game
import app.ackshually.viewer.library.GameCover
import app.ackshually.viewer.library.MyGamesScreen
import app.ackshually.viewer.rulebook.BookFiles
import app.ackshually.viewer.rulebook.pictureFrom
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import androidx.compose.ui.graphics.ImageBitmap

private const val PRIVACY_POLICY = "https://ackshually.app/privacy"

/** Sign in, then My Games, then a game: no page in between, and Back always leaves the game. */
@Composable
fun RootScreen(model: AppModel = viewModel()) {
    val account = model.account
    val viewer = model.viewer
    LifecycleStartEffect(model) {
        model.refresh()
        onStopOrDispose {}
    }
    when {
        account.signIn == null -> SignInScreen(
            account.pending?.email, account.isWorking, account.error, PRIVACY_POLICY,
            SignInActions(model::sendCode, model::signIn, account::changeEmail),
        )
        viewer != null -> {
            BackHandler(onBack = model::closeGame)
            GameScreen(viewer, model::closeGame)
        }
        else -> MyGamesScreen(
            model.library.library.games, model.library.isLoaded, model.library.problem,
            { Cover(it, model.files) }, model::open, model::refresh, model::signOut,
        )
    }
}

@Composable
private fun Cover(game: Game, files: BookFiles) {
    val width = with(LocalDensity.current) { Theme.Size.coverWidth.roundToPx() }
    val book = game.coverBook?.id
    val picture by produceState<ImageBitmap?>(null, book) {
        value = try {
            book?.let { pictureFrom(files.cover(it), width) }
        } catch (_: IOException) {
            null
        } catch (_: ServerError) {
            null
        }
    }
    GameCover(picture)
}
