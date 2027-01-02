package app.ackshually.viewer.app

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.LifecycleStartEffect
import app.ackshually.viewer.R
import app.ackshually.viewer.account.SignInActions
import app.ackshually.viewer.account.SignInScreen
import app.ackshually.viewer.add.AddGameModel
import app.ackshually.viewer.add.AddGameScreen
import app.ackshually.viewer.add.FoundScreen
import app.ackshually.viewer.add.ReviewActions
import app.ackshually.viewer.add.ReviewScreen
import app.ackshually.viewer.design.ConfirmDialog
import app.ackshually.viewer.game.GameScreen
import app.ackshually.viewer.game.ViewerModel
import app.ackshually.viewer.library.GameSettingsActions
import app.ackshually.viewer.library.GameSettingsScreen
import app.ackshually.viewer.library.MyGamesActions
import app.ackshually.viewer.library.MyGamesScreen
import app.ackshually.viewer.library.UndoBar
import app.ackshually.viewer.questions.QuestionsScreen
import app.ackshually.viewer.questions.byDay

private const val PRIVACY_POLICY = "https://ackshually.app/privacy"
private const val PDF = "application/pdf"

/** Sign in, then My Games, then a game: no page in between, and Back always leaves the game. */
@Composable
fun RootScreen(model: AppModel) {
    val account = model.account
    LifecycleStartEffect(model) {
        model.refresh()
        onStopOrDispose {}
    }
    val viewer = model.viewer
    val page = model.pages.lastOrNull()
    when {
        account.signIn == null -> SignInScreen(
            account.pending?.email, account.isWorking, account.error, PRIVACY_POLICY,
            SignInActions(model::sendCode, model::signIn, account::changeEmail),
        )
        model.review.batch != null -> Review(model)
        page is AppPage.AddGame -> AddGame(page.model, model)
        page is AppPage.GameSettings -> Settings(page.game, model)
        page is AppPage.Questions && viewer != null -> Questions(viewer, model)
        viewer != null -> {
            BackHandler(onBack = model::closeGame)
            GameScreen(viewer, model::closeGame, { model.show(AppPage.Questions) }, { model.show(AppPage.GameSettings(viewer.game.id)) })
        }
        else -> MyGames(model)
    }
}

@Composable
private fun MyGames(model: AppModel) {
    val actions = remember(model) {
        MyGamesActions(model::open, { model.show(AppPage.GameSettings(it.id)) }, { model.deleteGame(it.id) }, { model.showAddGame() }, model::refresh) { model.signOut() }
    }
    MyGamesScreen(
        model.library.library.games, model.library.isLoaded, model.library.problem, { BookCover(it.coverBook?.id, model.files) }, actions,
        notice = { UndoBar(model.editor.undo, model.editor::forgetUndo) },
    )
    if (model.wouldLose) {
        ConfirmDialog(
            stringResource(R.string.some_changes_arent_in_your_account_yet), stringResource(R.string.this_device_couldnt_send_them_check_your_connection_and_try),
            stringResource(R.string.sign_out_and_lose_them), { model.signOut(loses = true) }, model::staySignedIn,
        )
    }
}

@Composable
private fun Questions(viewer: ViewerModel, model: AppModel) {
    val turns = model.library.library.questions(viewer.game.id)
    QuestionsScreen(viewer.game.title, remember(turns) { byDay(turns) }, viewer.questionShown, model::openQuestion, model::back)
}

@Composable
private fun Settings(id: String, model: AppModel) {
    // Deleted on another device.
    val game = model.library.library.game(id) ?: return LaunchedEffect(id) { model.back() }
    val editor = model.editor
    val actions = remember(model, id) {
        GameSettingsActions(
            onPlay = { book, isIn -> editor.play(id, book, isIn) },
            onLanguage = { editor.setLanguage(id, it) },
            onRole = { book, role -> editor.setRole(id, book, role) },
            onRenameBook = { book, title -> editor.renameBook(id, book, title) },
            onBookLanguage = { book, language -> editor.setBookLanguage(id, book, language) },
            onRemoveBook = { editor.remove(id, it) },
            onAddBook = { model.showAddGame(id) },
            onRename = { editor.rename(id, it) },
            onDelete = { model.deleteGame(id) },
        )
    }
    GameSettingsScreen(game, game.language(model.reader), { BookCover(it.id, model.files) }, actions, model::back) { UndoBar(editor.undo, editor::forgetUndo) }
}

@Composable
private fun AddGame(adding: AddGameModel, model: AppModel) {
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { model.review(it, adding.from) }
    val chosen = adding.chosen
    if (chosen != null) {
        val page = foundPage(chosen, model.newBooks, isLarge = true)
        return FoundScreen(chosen, page, adding.isAdding, adding.problem, adding::add) { adding.choose(null) }
    }
    AddGameScreen(
        adding.from != null, adding.name, adding.search, adding.found, adding.problem, model.reader, { FoundCover(it, model.newBooks) },
        { adding.name = it }, adding::start, adding::choose, { picker.launch(arrayOf(PDF)) }, model::back,
    )
}

@Composable
private fun Review(model: AppModel) {
    val review = model.review
    val actions = remember(review) { ReviewActions(review::change, review::retry, review::drop, review::add, review::discard) }
    ReviewScreen(review.batch ?: return, review.isSuggested, review.isAdding, review.problem, { BookCover(it.id, model.files) }, actions)
}
