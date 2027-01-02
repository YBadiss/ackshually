package app.ackshually.viewer.design

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R

/** A page over My Games or a game, with a way back. [subtitle]: the game it's about. [bottom]: stays in view. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PageScreen(
    title: String,
    onBack: () -> Unit,
    subtitle: String? = null,
    actions: @Composable RowScope.() -> Unit = {},
    bottom: @Composable () -> Unit = {},
    notice: @Composable () -> Unit = {},
    content: @Composable ColumnScope.() -> Unit,
) {
    BackHandler(onBack = onBack)
    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(title, Modifier.semantics { heading() }, Theme.colors.label, style = Theme.type.barTitle, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        if (subtitle != null) Text(subtitle, color = Theme.colors.secondaryLabel, style = Theme.type.footnote, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                },
                navigationIcon = { IconButton(onBack) { Symbol(R.drawable.back, stringResource(R.string.back), tint = Theme.colors.label) } },
                actions = actions,
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Theme.colors.navigationBar, scrolledContainerColor = Theme.colors.navigationBar),
            )
        },
        bottomBar = bottom,
        snackbarHost = notice,
        containerColor = Theme.colors.groupedBackground,
    ) { edges -> Page(Modifier.padding(edges).fillMaxSize(), content) }
}
