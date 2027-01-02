package app.ackshually.viewer.answer

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceIn
import androidx.compose.ui.unit.dp
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.rulebook.PageLabel

/** There is room beside the page: a tablet, or a phone on its side. The iPhone's numbers. */
fun hasColumn(width: Dp, height: Dp) = width >= 640.dp && (width > height || minOf(width, height) >= 600.dp)

fun columnWidth(window: Dp): Dp = (window * 0.38f).coerceIn(320.dp, 460.dp)

/** The whole answer beside the rulebook (S5): every step is there, nothing to swipe. Tap one to see its line. */
@Composable
fun AnswerColumn(state: SheetState, navigator: CardNavigator, labels: (List<Quote>) -> List<PageLabel>, actions: AnswerActions, modifier: Modifier = Modifier) {
    val answer = (state as? SheetState.WithCards)?.answer
    val steps = answer?.let(navigator::steps).orEmpty()
    val scroll = rememberScrollState()
    LaunchedEffect(answer?.question, navigator.branch) { scroll.scrollTo(0) }
    Column(modifier.fillMaxWidth().verticalScroll(scroll).padding(Theme.spacing.sheetMargin, Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xl)) {
        AnswerHeader(state, navigator.branch, labels(steps.flatMap { it.quotes }), isWhole = true, actions)
        val ready = steps.filter { it.isReady }
        if (ready.isNotEmpty()) StepList(ready, navigator.card, { labels(it.quotes) }, actions.card)
        if (answer != null && !state.isBusy) {
            BranchRows(answer.branches, navigator.branch, actions.branch)
            Assumptions(answer.assumptions)
        }
    }
}

@Preview(widthDp = 360, heightDp = 700)
@Preview(widthDp = 320, heightDp = 300, locale = "fr")
@Composable
private fun ColumnPreview() = AckshuallyTheme {
    AnswerColumn(SheetState.Answer(sample), CardNavigator(), { q -> q.map { PageLabel(null, it.page) } }, AnswerActions(), Modifier.background(Theme.colors.sheet))
}
