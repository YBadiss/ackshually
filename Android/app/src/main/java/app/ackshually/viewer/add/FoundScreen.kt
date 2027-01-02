package app.ackshually.viewer.add

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.MainButton
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.Page
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read

/** One of the rulebooks found: is it the right one? Its first page says. */
@Composable
fun FoundScreen(book: Found, page: ImageBitmap?, isAdding: Boolean, problem: Words?, onAdd: () -> Unit, onBack: () -> Unit) = PageScreen(
    book.title, onBack,
    bottom = {
        Page(Modifier.background(Theme.colors.sheet).navigationBarsPadding()) {
            Column(Modifier.padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.m)) {
                if (problem != null) Note(problem.read(), color = Theme.colors.warning)
                if (isAdding) Note(stringResource(R.string.reading_the_rules_for_you))
                MainButton(stringResource(R.string.add_to_my_games), onAdd, isWorking = isAdding)
            }
        }
    },
) {
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Theme.spacing.xl),
        Arrangement.spacedBy(Theme.spacing.m),
        Alignment.CenterHorizontally,
    ) {
        if (page == null) CircularProgressIndicator(Modifier.padding(Theme.spacing.xxl))
        else Image(page, stringResource(R.string.first_page_of, book.title), Modifier.fillMaxWidth().background(Color.White), contentScale = ContentScale.FillWidth)
        Note(stringResource(R.string.page_1_of, book.pages, book.site))
    }
}

private val azul = Found("a", "Azul", "nextmovegames.com", 6, "en", 0)

@Looks
@Composable
private fun FoundPreview() = AckshuallyTheme { FoundScreen(azul, ImageBitmap(100, 140), isAdding = false, null, {}, {}) }

@Looks
@Composable
private fun AddingPreview() = AckshuallyTheme { FoundScreen(azul, null, isAdding = true, null, {}, {}) }
