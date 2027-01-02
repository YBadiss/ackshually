package app.ackshually.viewer.rulebook

import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.answer.Quote

/** A page as people find it: "p.4", or "Riverfolk p.4" when several books are open. */
data class PageLabel(val book: String?, val page: Int)

fun Shelf.label(page: Int): PageLabel = locate(page)?.let { PageLabel(it.book.title.takeIf { books.size > 1 }, it.page) } ?: PageLabel(null, page)

/** Each page once, as they are quoted. */
fun Shelf.labels(quotes: List<Quote>): List<PageLabel> = quotes.map { it.page }.distinct().map(::label)

/** "p. 4" in French stays on one line. */
private const val NO_BREAK = '\u00A0'

@Composable
fun PageLabel.read(): String = stringResource(R.string.page_short, page).replace(' ', NO_BREAK).let { if (book == null) it else "$book $it" }

@Composable
fun List<PageLabel>.read(): String = map { it.read() }.joinToString(", ")

/** "Root, page 4", for TalkBack. */
@Composable
fun bookPage(shelf: Shelf, state: RulebookState): String {
    val place by remember(shelf, state) { derivedStateOf { state.layout?.let { shelf.locate(it.middlePage(state.camera)) } } }
    return place?.let { stringResource(R.string.book_page, it.book.title, it.page) }.orEmpty()
}
