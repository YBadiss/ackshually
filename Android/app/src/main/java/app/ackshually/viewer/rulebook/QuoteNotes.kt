package app.ackshually.viewer.rulebook

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.answer.QuoteNote
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Theme

/** Over the page (S6): the next quote of the same step, and a note when the highlight isn't the whole quote. */
@Composable
fun QuoteNotes(index: Int, count: Int, note: QuoteNote?, page: PageLabel, onNext: () -> Unit, modifier: Modifier = Modifier) =
    FlowRow(modifier.fillMaxWidth().padding(Theme.spacing.l), if (note == null) Arrangement.End else Arrangement.SpaceBetween, Arrangement.spacedBy(Theme.spacing.s)) {
        if (note != null) Floating(stringResource(note.text))
        if (count > 1) {
            val quote = stringResource(R.string.quote_of, index + 1, count)
            Floating("${if (page.book == null) quote else "$quote · ${page.read()}"} ›", onNext)
        }
    }

private val QuoteNote.text: Int
    get() = when (this) {
        QuoteNote.Partial -> R.string.part_of_the_passage_highlighted
        QuoteNote.Missing -> R.string.line_not_found_heres_the_whole_page
        QuoteNote.Figure -> R.string.see_the_figure_on_this_page
    }

@Composable
private fun Floating(text: String, onClick: (() -> Unit)? = null) {
    val shape = RoundedCornerShape(Theme.radius.note)
    val words = @Composable { Text(text, Modifier.padding(Theme.spacing.l, Theme.spacing.m), Theme.colors.label, style = Theme.type.proof) }
    if (onClick == null) Surface(shape = shape, color = Theme.colors.glassScrim, shadowElevation = Theme.spacing.xxs, content = words)
    else Surface(onClick, shape = shape, color = Theme.colors.glassScrim, shadowElevation = Theme.spacing.xxs, content = words)
}

@Looks
@Composable
private fun NotesPreview() = AckshuallyTheme {
    Column {
        QuoteNotes(0, 2, null, PageLabel(null, 3), {})
        QuoteNotes(1, 2, QuoteNote.Partial, PageLabel("Riverfolk", 4), {})
        QuoteNotes(0, 1, QuoteNote.Missing, PageLabel(null, 3), {})
    }
}
