package app.ackshually.viewer.answer

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.isReadAloud
import app.ackshually.viewer.design.words
import app.ackshually.viewer.rulebook.PageLabel
import app.ackshually.viewer.server.Confidence
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

class AnswerActions(
    val card: (Int) -> Unit = {},
    val branch: (Int?) -> Unit = {},
    val stop: () -> Unit = {},
    val retry: () -> Unit = {},
    val close: () -> Unit = {},
)

/**
 * The answer over the rulebook (S5), at three heights. [bar]: the height of the text bar at its bottom, in pixels. [room]: the
 * most it can take. [onHeights]: what it measured, for the page behind to know what is covered.
 */
@Composable
fun AnswerSheet(
    state: SheetState,
    navigator: CardNavigator,
    labels: (List<Quote>) -> List<PageLabel>,
    drag: SheetDrag,
    bar: Float,
    room: Float,
    actions: AnswerActions,
    onHeights: (SheetHeights) -> Unit,
    modifier: Modifier = Modifier,
) {
    val answer = (state as? SheetState.WithCards)?.answer
    val steps = if (state is SheetState.Waiting) listOf(Step()) else answer?.let(navigator::steps).orEmpty()
    var content by remember { mutableStateOf(SheetContent()) }
    var measured by remember { mutableStateOf(SheetContent()) }
    LaunchedEffect(measured, state.isBusy) { content = content.next(measured, state.isBusy) }
    val heights = SheetHeights.of(content.header, content.cards, bar, room)
    LaunchedEffect(heights) { onHeights(heights) }

    val scope = rememberCoroutineScope()
    val isWhole = drag.height == SheetHeight.Expanded && steps.isNotEmpty()
    // Cards to swipe keep the later steps out of TalkBack's reach: it gets the whole answer, where they are a list.
    val opensWhole = isReadAloud() && steps.any { it.isReady }
    LaunchedEffect(opensWhole, answer?.question) { if (opensWhole) drag.to(SheetHeight.Expanded) }
    val scroll = rememberScrollState()
    LaunchedEffect(isWhole) { if (!isWhole) scroll.scrollTo(0) }
    val side = Modifier.padding(horizontal = Theme.spacing.sheetMargin)
    val shape = RoundedCornerShape(topStart = Theme.radius.group, topEnd = Theme.radius.group)
    Column(
        modifier.fillMaxSize().offset { IntOffset(0, drag.top.coerceAtMost(room).roundToInt()) }
            .shadow(Theme.Size.shadow, shape).background(Theme.colors.sheet, shape)
            .sheetDrag(drag, heights)
            .verticalScroll(scroll, enabled = isWhole)
            .padding(bottom = with(LocalDensity.current) { bar.toDp() }),
    ) {
        Column(Modifier.onSizeChanged { if (!isWhole) measured = measured.copy(header = it.height.toFloat()) }) {
            Grabber(isWhole) { scope.launch { drag.to(if (isWhole) SheetHeight.Medium else SheetHeight.Expanded) } }
            AnswerHeader(state, navigator.branch, labels(steps.flatMap { it.quotes }), isWhole, actions, side.padding(bottom = Theme.spacing.l))
        }
        // Pulled down, they are below the screen: TalkBack doesn't go there.
        val isHidden = drag.height == SheetHeight.Collapsed
        Column(Modifier.onSizeChanged { if (!isWhole) measured = measured.copy(cards = it.height.toFloat()) }.then(if (isHidden) Modifier.clearAndSetSemantics {} else Modifier)) {
            if (steps.isNotEmpty() && !isWhole) {
                // A new set of cards starts from its first.
                key(answer?.question, navigator.branch) {
                    StepCards(steps, navigator.card, state.isBusy, { labels(it.quotes) }, actions.card, { scope.launch { drag.to(SheetHeight.Expanded) } }, Modifier.padding(bottom = Theme.spacing.l))
                }
            }
            if (isWhole) {
                StepList(steps.filter { it.isReady }, navigator.card, { labels(it.quotes) }, { actions.card(it); scope.launch { drag.to(SheetHeight.Medium) } }, side.padding(bottom = Theme.spacing.l))
            }
            if (answer != null && !state.isBusy) BranchRows(answer.branches, navigator.branch, actions.branch, side.padding(bottom = Theme.spacing.l))
        }
        if (isWhole && answer != null) Assumptions(answer.assumptions, side.padding(bottom = Theme.spacing.l))
    }
}

/** A tap does what dragging does, for those who can't drag. */
@Composable
private fun Grabber(isWhole: Boolean, onClick: () -> Unit) {
    val name = stringResource(if (isWhole) R.string.show_less else R.string.show_the_whole_answer)
    Box(
        Modifier.fillMaxWidth().height(Theme.spacing.xxl).semantics { contentDescription = name }.clickable(null, null, role = Role.Button, onClick = onClick),
        Alignment.Center,
    ) { GrabberLine() }
}

@Composable
private fun GrabberLine() {
    Box(Modifier.size(Theme.Size.grabberWidth, Theme.Size.grabberHeight).background(Theme.colors.separator, CircleShape))
}

internal val sample = LiveAnswer(
    question = "Can I move twice?",
    phase = AnswerPhase.Done,
    verdict = "Yes, once per turn for each warrior.",
    confidence = Confidence.Stated,
    steps = listOf(
        Step("General rule", "On your turn you may take two moves. Each one moves any number of your warriors.", listOf(Quote(3, emptyList())), isReady = true),
        Step("Ruling", "You must rule the clearing you leave or the one you go to.", listOf(Quote(4, emptyList())), isReady = true),
    ),
    branches = listOf(Branch("With a boat", "You may also move along the river.", emptyList())),
)

@Composable
private fun SheetPreview(state: SheetState) = AckshuallyTheme {
    Box(Modifier.fillMaxSize().background(Theme.colors.canvas), Alignment.BottomCenter) {
        AnswerSheet(state, CardNavigator(), { q -> q.map { PageLabel(null, it.page) } }, rememberSheetDrag(), bar = 0f, room = 1800f, AnswerActions(), {})
    }
}

@Looks
@Composable
private fun AnswerPreview() = SheetPreview(SheetState.Answer(sample))

@Looks
@Composable
private fun WaitingPreview() = SheetPreview(SheetState.Waiting("Can I move twice?", words(R.string.let_me_check), null))

@Looks
@Composable
private fun ReadingPreview() = SheetPreview(SheetState.Reading(words(R.string.pages_let_me_read_it_first, 283), listOf(words(R.string.about_a_minute_left), words(R.string.only_this_once))))

@Looks
@Composable
private fun FailedPreview() = SheetPreview(SheetState.Failed(words(R.string.no_answer_came_back_try_again_in_a_moment)))
