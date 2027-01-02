package app.ackshually.viewer.game

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.AnswerActions
import app.ackshually.viewer.answer.AnswerSheet
import app.ackshually.viewer.answer.SheetHeight
import app.ackshually.viewer.answer.SheetHeights
import app.ackshually.viewer.answer.SheetState
import app.ackshually.viewer.answer.isBusy
import app.ackshually.viewer.answer.rememberSheetDrag
import app.ackshually.viewer.ask.AskBar
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.photo.LocalPhotos
import app.ackshually.viewer.photo.PhotoActions
import app.ackshually.viewer.rulebook.QuoteNotes
import app.ackshually.viewer.rulebook.RulebookState
import app.ackshually.viewer.rulebook.RulebookView
import app.ackshually.viewer.rulebook.label
import app.ackshually.viewer.rulebook.labels
import app.ackshually.viewer.talk.TalkScreen
import kotlinx.coroutines.launch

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

/** The rulebook (S4), the answer over it, and the text bar, always there. */
@Composable
private fun RulesScreen(model: ViewerModel, photos: PhotoActions, pages: GameBarActions) {
    val rulebook = model.rulebook
    val scope = rememberCoroutineScope()
    Scaffold(
        topBar = {
            val shelf = model.shelf
            GameBar(
                model.game.title, model.game.addOnsInPlay, model.mode, model::enter, pages,
                books = shelf?.books?.takeIf { it.size > 1 }?.map { it.title }.orEmpty(),
                onBook = { i -> scope.launch { shelf?.let { rulebook.goTo(it.firstPage(it.books[i])) } } },
                onShowAnswer = model::showAnswer.takeIf { model.hasHiddenAnswer },
            )
        },
        containerColor = Theme.colors.canvas,
    ) { edges ->
        Box(Modifier.padding(top = edges.calculateTopPadding()).fillMaxSize()) { Rules(model, rulebook, photos) }
    }
    AnswerHaptics(model.sheet)
}

@Composable
private fun Rules(model: ViewerModel, rulebook: RulebookState, photos: PhotoActions) {
    val drag = rememberSheetDrag()
    val sheet = model.sheet
    var bar by remember { mutableFloatStateOf(0f) }
    var room by remember { mutableFloatStateOf(0f) }
    var heights by remember { mutableStateOf<SheetHeights?>(null) }
    val covered = if (sheet == null) bar else heights?.get(minOf(drag.height, SheetHeight.Medium)) ?: bar

    val pictures = model.pictures
    if (pictures == null) Opening(model.shelfProblem, model::openBooks) else RulebookView(pictures, rulebook, model.quote, covered)
    Notes(model)

    Box(Modifier.fillMaxSize().imePadding().onSizeChanged { room = it.height.toFloat() }) {
        if (sheet != null && room > 0) {
            val actions = remember(model) { AnswerActions(model::toCard, model::toBranch, model::stop, model::retry, model::close) }
            AnswerSheet(sheet, model.navigator, { model.shelf?.labels(it).orEmpty() }, drag, bar, room, actions, { heights = it })
        }
        AskBar(
            model.ask.draft, { model.ask.draft = it }, model.ask.photos, photos, model.isReading, model::send,
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().onSizeChanged { bar = it.height.toFloat() }
                .background(Theme.colors.sheet).navigationBarsPadding().padding(Theme.spacing.xl, Theme.spacing.m),
        )
    }
}

@Composable
private fun Notes(model: ViewerModel) {
    val quote = model.quote ?: return
    val shelf = model.shelf ?: return
    val count = (model.sheet as? SheetState.WithCards)?.answer?.let(model.navigator::step)?.quotes?.size ?: return
    QuoteNotes(model.navigator.quote, count, quote.note, shelf.label(quote.page), model::nextQuote)
}

/** The pages are on their way, or can't be had. */
@Composable
private fun Opening(problem: Words?, onRetry: () -> Unit) = Column(
    Modifier.fillMaxSize().padding(Theme.spacing.xxl), Arrangement.spacedBy(Theme.spacing.l, Alignment.CenterVertically), Alignment.CenterHorizontally,
) {
    if (problem == null) return@Column CircularProgressIndicator()
    Text(problem.read(), color = Theme.colors.secondaryLabel, style = Theme.type.row, textAlign = TextAlign.Center)
    TextButton(onRetry) { Text(stringResource(R.string.try_again)) }
}

/** A knock when the answer is complete or the book is read, another when that fails. */
@Composable
private fun AnswerHaptics(sheet: SheetState?) {
    val haptics = LocalHapticFeedback.current
    var wasWaiting by remember { mutableStateOf(false) }
    val isWaiting = sheet is SheetState.Reading || sheet?.isBusy == true
    LaunchedEffect(isWaiting) {
        if (wasWaiting && !isWaiting) haptics.performHapticFeedback(if (sheet is SheetState.Failed) HapticFeedbackType.Reject else HapticFeedbackType.Confirm)
        wasWaiting = isWaiting
    }
}
