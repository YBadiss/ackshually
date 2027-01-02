package app.ackshually.viewer.game

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import app.ackshually.viewer.photo.LocalPhotos
import app.ackshually.viewer.photo.PhotoActions
import app.ackshually.viewer.talk.TalkScreen

/** An open game, in Talk or in Rules. Back leaves the game from both. */
@Composable
fun GameScreen(model: ViewerModel, onBack: () -> Unit, onQuestions: () -> Unit, onSettings: () -> Unit) {
    // Also on the way back from Game Settings.
    val inPlay = model.inPlay
    LaunchedEffect(model, inPlay) { model.booksChanged() }
    val onTable = model.onTable
    LaunchedEffect(model, onTable) { model.openBooks() }
    val pages = remember(onBack, onQuestions, onSettings) { GameBarActions(onBack, onQuestions, onSettings) }
    val photos = remember(model) { PhotoActions(model::addPhotos, model.ask::remove) }
    CompositionLocalProvider(LocalPhotos provides model::photo) {
        when (model.mode) {
            GameMode.Talk -> TalkScreen(model.talk, model.ask.photos, model.suggestions, model.coverColor, photos, model::retryAloud) {
                GameBar(model.game.title, model.game.addOnsInPlay, model.mode, model::enter, pages)
            }
            GameMode.Rules -> RulesScreen(model, photos, pages)
        }
    }
}
