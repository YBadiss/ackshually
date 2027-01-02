package app.ackshually.viewer.settings

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** Settings (S16): light or dark, the account, and inviting people once it's known they can. [build]: testers quote it. */
@Composable
fun SettingsScreen(
    appearance: Appearance,
    email: String,
    canInvite: Boolean,
    build: String,
    onAppearance: (Appearance) -> Unit,
    onAccount: () -> Unit,
    onInvite: () -> Unit,
    onBack: () -> Unit,
) = PageScreen(stringResource(R.string.settings), onBack) {
    Column(Modifier.verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
        Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
            Text(stringResource(R.string.appearance), Modifier.semantics { heading() }, Theme.colors.secondaryLabel, style = Theme.type.sectionHeader)
            AppearancePicker(appearance, onAppearance)
        }
        GroupedSection(title = stringResource(R.string.account), rows = listOfNotNull<@Composable () -> Unit>(
            { PageRow(email, onAccount) },
            if (canInvite) ({ PageRow(stringResource(R.string.invite_people), onInvite) }) else null,
        ))
        SelectionContainer(Modifier.fillMaxWidth()) {
            Text(build, Modifier.fillMaxWidth(), Theme.colors.secondaryLabel, textAlign = TextAlign.Center, style = Theme.type.footnote)
        }
    }
}

@Composable
private fun AppearancePicker(chosen: Appearance, onChoose: (Appearance) -> Unit) = SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
    Appearance.entries.forEachIndexed { i, appearance ->
        SegmentedButton(
            appearance == chosen, { onChoose(appearance) }, SegmentedButtonDefaults.itemShape(i, Appearance.entries.size), icon = {},
            colors = SegmentedButtonDefaults.colors(activeContainerColor = Theme.colors.tint, activeContentColor = Theme.colors.onTint, inactiveContainerColor = Theme.colors.card),
        ) { Text(stringResource(appearance.label), maxLines = 1) }
    }
}

/** Opens another page. */
@Composable
private fun PageRow(text: String, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().clickable(onClick = onClick).heightIn(min = Theme.Size.tapTarget).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.m),
    Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically,
) {
    Text(text, Modifier.weight(1f), Theme.colors.label, style = Theme.type.row)
    Symbol(R.drawable.forward, null)
}

@Looks
@Composable
private fun SettingsPreview() = AckshuallyTheme { SettingsScreen(Appearance.System, "sam@example.com", true, "Version 0.1 (1) · abc1234 · 2 Jan", {}, {}, {}, {}) }
