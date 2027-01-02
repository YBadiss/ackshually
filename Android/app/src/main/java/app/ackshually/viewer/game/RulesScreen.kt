package app.ackshually.viewer.game

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.AnswerActions
import app.ackshually.viewer.answer.AnswerColumn
import app.ackshually.viewer.answer.AnswerSheet
import app.ackshually.viewer.answer.SheetHeight
import app.ackshually.viewer.answer.SheetHeights
import app.ackshually.viewer.answer.SheetState
import app.ackshually.viewer.answer.columnWidth
import app.ackshually.viewer.answer.hasColumn
import app.ackshually.viewer.answer.isBusy
import app.ackshually.viewer.answer.rememberSheetDrag
import app.ackshually.viewer.ask.AskBar
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.photo.PhotoActions
import app.ackshually.viewer.rulebook.QuoteNotes
import app.ackshually.viewer.rulebook.RulebookState
import app.ackshually.viewer.rulebook.RulebookView
import app.ackshually.viewer.rulebook.label
import app.ackshually.viewer.rulebook.labels
import kotlinx.coroutines.launch

/** The rulebook (S4), the answer over it or beside it, and the text bar, always there. */
@Composable
fun RulesScreen(model: ViewerModel, photos: PhotoActions, pages: GameBarActions) {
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
private fun Rules(model: ViewerModel, rulebook: RulebookState, photos: PhotoActions) = BoxWithConstraints {
    val actions = remember(model) { AnswerActions(model::toCard, model::toBranch, model::stop, model::retry, model::close) }
    val askBar = @Composable { modifier: Modifier ->
        AskBar(model.ask.draft, { model.ask.draft = it }, model.ask.photos, photos, model.isReading, model::send, modifier.padding(Theme.spacing.xl, Theme.spacing.m))
    }
    val sheet = model.sheet
    if (sheet != null && hasColumn(maxWidth, maxHeight)) Beside(model, rulebook, sheet, actions, columnWidth(maxWidth), askBar)
    else Over(model, rulebook, sheet, actions, askBar)
}

/** Upright phones: the answer and the text bar are over the page. */
@Composable
private fun Over(model: ViewerModel, rulebook: RulebookState, sheet: SheetState?, actions: AnswerActions, askBar: @Composable (Modifier) -> Unit) = Box {
    val drag = rememberSheetDrag()
    var bar by remember { mutableFloatStateOf(0f) }
    var room by remember { mutableFloatStateOf(0f) }
    var heights by remember { mutableStateOf<SheetHeights?>(null) }
    Pages(model, rulebook, covered = if (sheet == null) bar else heights?.get(minOf(drag.height, SheetHeight.Medium)) ?: bar)
    Box(Modifier.fillMaxSize().imePadding().onSizeChanged { room = it.height.toFloat() }) {
        if (sheet != null && room > 0) AnswerSheet(sheet, model.navigator, { model.shelf?.labels(it).orEmpty() }, drag, bar, room, actions, { heights = it })
        Box(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().onSizeChanged { bar = it.height.toFloat() }.background(Theme.colors.sheet)
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom)),
            Alignment.Center,
        ) { askBar(Modifier.widthIn(max = Theme.Size.pageMaxWidth)) }
    }
}

/** Tablets and phones on their side: a column beside the page, with the text bar under the answer. */
@Composable
private fun Beside(model: ViewerModel, rulebook: RulebookState, sheet: SheetState, actions: AnswerActions, width: Dp, askBar: @Composable (Modifier) -> Unit) = Row {
    Box(Modifier.weight(1f).fillMaxHeight()) { Pages(model, rulebook, covered = WindowInsets.navigationBars.getBottom(LocalDensity.current).toFloat()) }
    VerticalDivider(color = Theme.colors.chromeSeparator)
    Column(Modifier.background(Theme.colors.sheet).windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.End + WindowInsetsSides.Bottom)).width(width).fillMaxHeight()) {
        AnswerColumn(sheet, model.navigator, { model.shelf?.labels(it).orEmpty() }, actions, Modifier.weight(1f))
        askBar(Modifier)
    }
}

@Composable
private fun Pages(model: ViewerModel, rulebook: RulebookState, covered: Float) {
    val pictures = model.pictures
    if (pictures == null) Opening(model.shelfProblem, model::openBooks) else RulebookView(pictures, rulebook, model.quote, covered)
    Notes(model)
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
