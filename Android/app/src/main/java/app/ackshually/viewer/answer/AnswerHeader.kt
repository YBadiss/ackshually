package app.ackshually.viewer.answer

import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Labelled
import app.ackshually.viewer.design.Meeple
import app.ackshually.viewer.design.MeepleMood
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.read
import app.ackshually.viewer.photo.QuestionPhoto
import app.ackshually.viewer.rulebook.PageLabel
import app.ackshually.viewer.rulebook.read
import app.ackshually.viewer.server.Confidence

/**
 * Always on top of the sheet: the meeple, the verdict and where it comes from; or the question with a waiting line, a book
 * being read, what went wrong. [isWhole]: the sheet is at its full height, with room for the question and the whole verdict.
 */
@Composable
fun AnswerHeader(state: SheetState, branch: Int?, pages: List<PageLabel>, isWhole: Boolean, actions: AnswerActions, modifier: Modifier = Modifier) =
    Row(modifier.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.l)) {
        // The words need its room at the largest sizes.
        if (LocalDensity.current.fontScale < 1.5f) Meeple(Modifier.width(Theme.Size.smallMeeple), mood = if (state is SheetState.Waiting || state is SheetState.Reading) MeepleMood.Reading else MeepleMood.Calm)
        Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xs)) {
            when (state) {
                is SheetState.Waiting -> Waiting(state)
                is SheetState.Answer -> Verdict(state.answer, branch, pages, isWhole)
                is SheetState.Reading -> Reading(state)
                is SheetState.Failed -> Failed(state, actions.retry)
            }
        }
        val photos = (state as? SheetState.Waiting)?.photos ?: (state as? SheetState.Answer)?.answer?.photos
        if (!photos.isNullOrEmpty()) QuestionPhoto(photos, Modifier.width(Theme.Size.tapTarget))
        when {
            state.isBusy -> RoundButton(R.drawable.stop, stringResource(R.string.stop), actions.stop)
            state is SheetState.Answer || state is SheetState.Failed -> RoundButton(R.drawable.close, stringResource(R.string.close), actions.close)
        }
    }

@Composable
private fun RoundButton(@DrawableRes icon: Int, name: String, onClick: () -> Unit) =
    FilledTonalIconButton(onClick, colors = IconButtonDefaults.filledTonalIconButtonColors(containerColor = Theme.colors.fieldFill)) { Symbol(icon, name, tint = Theme.colors.label) }

/** As tall as a two-line verdict, whatever it says: the cards hold still. */
@Composable
private fun ColumnScope.Waiting(state: SheetState.Waiting) {
    Text(state.question, color = Theme.colors.secondaryLabel, style = Theme.type.question, maxLines = 1, overflow = TextOverflow.Ellipsis)
    Text(state.line.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.label, style = Theme.type.verdict, minLines = 2, maxLines = 2)
}

@Composable
private fun ColumnScope.Verdict(answer: LiveAnswer, branch: Int?, pages: List<PageLabel>, isWhole: Boolean) {
    val case = branch?.let(answer.branches::getOrNull)
    val needsMore = answer.confidence == Confidence.NeedsMore
    if (isWhole) Text(answer.restated.ifEmpty { answer.question }, color = Theme.colors.secondaryLabel, style = Theme.type.question)
    if (case != null) Labelled(R.drawable.branch, stringResource(R.string.if_condition, case.condition.replaceFirstChar { it.lowercase() }), Theme.type.cardCaption, color = Theme.colors.tint)
    Text(
        case?.verdict ?: answer.verdict, Modifier.semantics { heading(); liveRegion = LiveRegionMode.Polite }, Theme.colors.label,
        style = Theme.type.verdict, maxLines = if (isWhole || needsMore) Int.MAX_VALUE else 3, overflow = TextOverflow.Ellipsis,
    )
    // "I need more" isn't an answer: nothing to prove.
    if (answer.confidence != null && !needsMore) ProofLine(answer.confidence, pages)
    if (answer.phase == AnswerPhase.Stopped) Text(stringResource(R.string.stopped_early), color = Theme.colors.secondaryLabel, style = Theme.type.footnote)
}

/** "It's in the rules · p.3, p.4" */
@Composable
private fun ProofLine(confidence: Confidence, pages: List<PageLabel>) {
    val (icon, color, phrase) = when (confidence) {
        Confidence.Stated -> Triple(R.drawable.stated, Theme.colors.stated, R.string.its_in_the_rules)
        Confidence.Inferred -> Triple(R.drawable.warning, Theme.colors.inferred, R.string.worked_out_from_the_rules)
        else -> Triple(R.drawable.unknown, Theme.colors.secondaryLabel, R.string.the_rules_dont_say)
    }
    Labelled(icon, listOf(stringResource(phrase), pages.read()).filter { it.isNotEmpty() }.joinToString(" · "), Theme.type.proof, iconColor = color)
}

@Composable
private fun ColumnScope.Reading(state: SheetState.Reading) {
    Text(state.says.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.label, style = Theme.type.verdict)
    Text(state.details.map { it.read() }.joinToString(" "), color = Theme.colors.secondaryLabel, style = Theme.type.proof)
}

@Composable
private fun ColumnScope.Failed(state: SheetState.Failed, onRetry: () -> Unit) {
    Labelled(R.drawable.warning, stringResource(R.string.bad_roll), Theme.type.verdict, color = Theme.colors.label)
    Text(state.why.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.secondaryLabel, style = Theme.type.proof)
    if (state.canRetry) Button(onRetry) { Text(stringResource(R.string.try_again)) }
}
