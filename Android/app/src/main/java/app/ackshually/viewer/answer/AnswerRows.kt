package app.ackshually.viewer.answer

import androidx.annotation.DrawableRes
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.rulebook.PageLabel
import app.ackshually.viewer.rulebook.read

/** Every step in full, where the cards were: tap one to go to its card (S9). */
@Composable
fun StepList(steps: List<Step>, current: Int, pages: (Step) -> List<PageLabel>, onStep: (Int) -> Unit, modifier: Modifier = Modifier) =
    GroupedSection(modifier, stringResource(R.string.steps), steps.mapIndexed { i, step -> { StepRow(i, step, i == current, pages(step)) { onStep(i) } } })

@Composable
private fun StepRow(index: Int, step: Step, isCurrent: Boolean, pages: List<PageLabel>, onClick: () -> Unit) =
    Row(Modifier.clickable(onClick = onClick).semantics { selected = isCurrent }.padding(Theme.spacing.xl, Theme.spacing.l), Arrangement.spacedBy(Theme.spacing.l)) {
        Text("${index + 1}", color = Theme.colors.secondaryLabel, style = Theme.type.row)
        Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Theme.spacing.s)) {
                Text(step.title.ifEmpty { stringResource(R.string.step_number, index + 1) }, Modifier.weight(1f), if (isCurrent) Theme.colors.tint else Theme.colors.label, style = Theme.type.row)
                if (pages.isNotEmpty()) Text(pages.read(), color = Theme.colors.secondaryLabel, style = Theme.type.rowValue)
            }
            Text(step.text, color = Theme.colors.secondaryLabel, style = Theme.type.rowValue)
        }
    }

/** "Without a Battery · Discard all 3 ›": tap a case to see its steps, and Main Answer to come back. */
@Composable
fun BranchRows(branches: List<Branch>, current: Int?, onBranch: (Int?) -> Unit, modifier: Modifier = Modifier) {
    if (branches.isEmpty()) return
    val back: (@Composable () -> Unit)? = if (current == null) null else ({ CaseRow(R.drawable.undo, stringResource(R.string.main_answer), null, null) { onBranch(null) } })
    GroupedSection(
        modifier,
        rows = listOfNotNull(back) + branches.mapIndexed { i, b ->
            { CaseRow(R.drawable.branch, b.condition, b.verdict, if (i == current) R.drawable.check else R.drawable.forward) { onBranch(if (i == current) null else i) } }
        },
    )
}

@Composable
private fun CaseRow(@DrawableRes icon: Int, title: String, value: String?, @DrawableRes end: Int?, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = Theme.Size.tapTarget).padding(Theme.spacing.xl, Theme.spacing.m),
    Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically,
) {
    Symbol(icon, null, tint = Theme.colors.tint)
    Column(Modifier.weight(1f)) {
        Text(title, color = Theme.colors.label, style = Theme.type.row)
        if (value != null) Text(value, color = Theme.colors.secondaryLabel, style = Theme.type.rowValue)
    }
    if (end != null) Symbol(end, null)
}

/** What the answer took for granted. */
@Composable
fun Assumptions(assumptions: List<String>, modifier: Modifier = Modifier) {
    if (assumptions.isEmpty()) return
    GroupedSection(modifier, stringResource(R.string.assumes), assumptions.map { { Text(it, Modifier.fillMaxWidth().padding(Theme.spacing.xl, Theme.spacing.l), Theme.colors.label, style = Theme.type.row) } })
}
