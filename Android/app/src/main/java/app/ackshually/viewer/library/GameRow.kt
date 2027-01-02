package app.ackshually.viewer.library

import android.icu.text.RelativeDateTimeFormatter
import android.icu.text.RelativeDateTimeFormatter.AbsoluteUnit
import android.icu.text.RelativeDateTimeFormatter.Direction
import android.icu.text.RelativeDateTimeFormatter.RelativeDateTimeUnit
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import java.time.Duration
import java.time.Instant

/**
 * One game: its cover, name, how many rulebooks when there are several, and when it was last opened (null: it came with the
 * account). [onHold]: a long press.
 */
@Composable
fun GameRow(title: String, books: Int, opened: Instant?, cover: @Composable () -> Unit, onOpen: () -> Unit, onHold: () -> Unit, modifier: Modifier = Modifier) = Row(
    modifier.fillMaxWidth().background(Theme.colors.groupedBackground)
        .combinedClickable(onLongClickLabel = stringResource(R.string.more), onLongClick = onHold, onClick = onOpen).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.l),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    cover()
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
        Text(title, color = Theme.colors.label, style = Theme.type.gameTitle)
        if (books > 1) Detail(pluralStringResource(R.plurals.number_of_rulebooks, books, books))
        Detail(if (opened == null) stringResource(R.string.on_the_house) else stringResource(R.string.opened, ago(opened)))
    }
    Symbol(R.drawable.forward, null)
}

@Composable
private fun Detail(text: String) = Text(text, color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)

/** "yesterday", "2 weeks ago". */
@Composable
private fun ago(t: Instant): String {
    val locale = LocalConfiguration.current.locales[0]
    val format = RelativeDateTimeFormatter.getInstance(locale)
    val age = Duration.between(t, Instant.now())
    if (age.toMinutes() < 1) return format.format(Direction.PLAIN, AbsoluteUnit.NOW)
    val (count, unit) = count(age)
    return format.format(-count.toDouble(), unit)
}

private fun count(d: Duration): Pair<Long, RelativeDateTimeUnit> = when {
    d.toHours() < 1 -> d.toMinutes() to RelativeDateTimeUnit.MINUTE
    d.toDays() < 1 -> d.toHours() to RelativeDateTimeUnit.HOUR
    d.toDays() < 7 -> d.toDays() to RelativeDateTimeUnit.DAY
    d.toDays() < 30 -> d.toDays() / 7 to RelativeDateTimeUnit.WEEK
    d.toDays() < 365 -> d.toDays() / 30 to RelativeDateTimeUnit.MONTH
    else -> d.toDays() / 365 to RelativeDateTimeUnit.YEAR
}

/** A rulebook's first page as a small printed cover; a book until it's here. */
@Composable
fun GameCover(picture: ImageBitmap?) {
    val shape = RoundedCornerShape(Theme.radius.cover)
    Box(
        Modifier.width(Theme.Size.coverWidth).aspectRatio(0.75f).clip(shape).background(Theme.colors.card).border(Theme.Size.hairline, Theme.colors.separator, shape),
        Alignment.Center,
    ) {
        if (picture == null) Symbol(R.drawable.book, null)
        else Image(picture, null, Modifier.fillMaxSize(), Alignment.TopCenter, ContentScale.Crop)
    }
}
