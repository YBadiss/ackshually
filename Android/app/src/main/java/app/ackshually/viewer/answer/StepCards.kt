package app.ackshually.viewer.answer

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R
import app.ackshually.viewer.design.DesignTokens
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.rulebook.PageLabel
import app.ackshually.viewer.rulebook.read
import kotlinx.coroutines.flow.drop

/** More steps than this (setting up a game) are counted instead. */
private const val MOST_DOTS = 12

/** The steps to swipe, the next one peeking, all as tall as the tallest (S5). [busy]: more may come, so nothing shrinks. */
@Composable
fun StepCards(steps: List<Step>, current: Int, busy: Boolean, pages: (Step) -> List<PageLabel>, onCard: (Int) -> Unit, onMore: (Int) -> Unit, modifier: Modifier = Modifier) {
    if (steps.isEmpty()) return
    val pager = rememberPagerState(current) { steps.size }
    val select by rememberUpdatedState(onCard)
    LaunchedEffect(pager) { snapshotFlow { pager.settledPage }.drop(1).collect { select(it) } }
    LaunchedEffect(current) { if (pager.targetPage != current) pager.animateScrollToPage(current) }
    var tallest by remember(busy) { mutableIntStateOf(0) }
    val least = maxOf(Theme.Size.cardMinHeight, with(LocalDensity.current) { tallest.toDp() })
    Column(modifier.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.m), Alignment.CenterHorizontally) {
        BoxWithConstraints {
            val side = Theme.spacing.sheetMargin + maxWidth * DesignTokens.Evidence.cardPeekFraction / 2
            HorizontalPager(pager, contentPadding = PaddingValues(horizontal = side), pageSpacing = Theme.spacing.m, beyondViewportPageCount = steps.size, verticalAlignment = Alignment.Top) { i ->
                Box(Modifier.heightIn(min = least).fillMaxWidth().background(Theme.colors.card, RoundedCornerShape(Theme.radius.card))) {
                    Box(Modifier.onGloballyPositioned { tallest = maxOf(tallest, it.size.height) }) { StepCard(steps[i], i, pages(steps[i])) { onMore(i) } }
                }
            }
        }
        if (steps.size > 1 || busy) Dots(steps.size, pager.currentPage)
    }
}

@Composable
private fun StepCard(step: Step, index: Int, pages: List<PageLabel>, onMore: () -> Unit) =
    Column(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}.padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.l), Arrangement.spacedBy(Theme.spacing.xs)) {
        if (!step.isReady) return@Column Placeholder()
        var isCut by remember(step.text) { mutableStateOf(false) }
        Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.s)) {
            Text(step.title.ifEmpty { stringResource(R.string.step_number, index + 1) }, Modifier.weight(1f), Theme.colors.secondaryLabel, style = Theme.type.cardCaption)
            if (pages.isNotEmpty()) Text(pages.read(), color = Theme.colors.secondaryLabel, style = Theme.type.cardCaption)
        }
        Text(step.text, color = Theme.colors.label, style = Theme.type.cardBody, maxLines = MOST_LINES, overflow = TextOverflow.Ellipsis, onTextLayout = { isCut = it.hasVisualOverflow })
        if (isCut) TextButton(onMore, contentPadding = PaddingValues()) { Text(stringResource(R.string.more)) }
    }

private const val MOST_LINES = 5

/** As tall as a card can be without "More": the sheet doesn't grow while the steps arrive. */
@Composable
private fun Placeholder() {
    val loading = stringResource(R.string.next_step_loading)
    Column(Modifier.clearAndSetSemantics { contentDescription = loading }, Arrangement.spacedBy(Theme.spacing.xs)) {
        Text(stringResource(R.string.reading), color = Theme.colors.secondaryLabel, style = Theme.type.cardCaption)
        repeat(MOST_LINES) { i ->
            Box(Modifier.fillMaxWidth()) {
                Text("", style = Theme.type.cardBody)
                Box(
                    Modifier.matchParentSize().padding(vertical = Theme.spacing.xs).fillMaxWidth(if (i == MOST_LINES - 1) 0.6f else 1f)
                        .background(Theme.colors.separator, CircleShape),
                )
            }
        }
    }
}

@Composable
private fun Dots(count: Int, current: Int) {
    val name = stringResource(R.string.step_of, current + 1, count)
    Box(Modifier.clearAndSetSemantics { contentDescription = name }) {
        if (count > MOST_DOTS) return@Box Text("${current + 1} / $count", color = Theme.colors.secondaryLabel, style = Theme.type.footnote)
        Row(horizontalArrangement = Arrangement.spacedBy(Theme.spacing.s)) {
            repeat(count) { Box(Modifier.size(Theme.Size.dot).background(if (it == current) Theme.colors.label else Theme.colors.secondaryLabel.copy(alpha = 0.3f), CircleShape)) }
        }
    }
}
