package app.ackshually.viewer.add

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.read

/** A picked PDF on its way to its game, or why it won't get there. */
@Composable
fun ComingRow(book: NewBook, onRetry: () -> Unit, onDrop: () -> Unit) = Row(
    Modifier.fillMaxWidth().padding(start = Theme.spacing.xl, top = Theme.spacing.m, bottom = Theme.spacing.m, end = Theme.spacing.s),
    Arrangement.spacedBy(Theme.spacing.m),
    Alignment.CenterVertically,
) {
    val stage = book.stage
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.s)) {
        Text(book.file, color = Theme.colors.label, style = Theme.type.row, maxLines = 2, overflow = TextOverflow.Ellipsis)
        when (stage) {
            is Stage.Sending -> LinearProgressIndicator({ stage.share }, Modifier.fillMaxWidth())
            is Stage.Failed -> Text(stage.why.read(), color = Theme.colors.warning, style = Theme.type.footnote)
            Stage.Waiting, Stage.Placed -> {}
            Stage.Preparing -> Doing(stringResource(R.string.reading_the_rules_for_you))
            Stage.Sorting -> Doing(stringResource(R.string.sorting_the_pile))
        }
        if (stage is Stage.Failed && stage.canRetry) TextButton(onRetry) { Text(stringResource(R.string.try_again)) }
    }
    IconButton(onDrop) { Symbol(R.drawable.close, "${stringResource(R.string.remove)}, ${book.file}") }
}

@Composable
private fun Doing(text: String) {
    Text(text, color = Theme.colors.secondaryLabel, style = Theme.type.footnote)
    LinearProgressIndicator(Modifier.fillMaxWidth())
}
