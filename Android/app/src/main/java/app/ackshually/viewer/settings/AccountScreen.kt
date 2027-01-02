package app.ackshually.viewer.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.account.SignOut
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.ConfirmDialog
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.PlainRow
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words

/** [onSignOut]: loses the changes that couldn't be sent when its second value is true. */
class AccountActions(val onSignOut: (SignOut, Boolean) -> Unit = { _, _ -> }, val onStay: () -> Unit = {}, val onDelete: () -> Unit = {})

/** Settings › the account: whether everything is saved to it, signing out, deleting it. [wouldLose]: signing out that way would lose changes; asked again. */
@Composable
fun AccountScreen(
    email: String,
    isSaved: Boolean,
    isWorking: Boolean,
    problem: Words?,
    wouldLose: SignOut?,
    privacyPolicy: String,
    actions: AccountActions,
    onBack: () -> Unit,
) {
    val browser = LocalUriHandler.current
    var isLeaving by remember { mutableStateOf(false) }
    var isDeleting by remember { mutableStateOf(false) }
    PageScreen(stringResource(R.string.account), onBack) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
            GroupedSection(rows = listOf(
                { Fact(stringResource(R.string.email), email) },
                { Fact(stringResource(R.string.games), stringResource(if (isSaved) R.string.saved else R.string.not_all_saved)) },
            ))
            Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
                GroupedSection(rows = listOf(
                    { PlainRow(stringResource(R.string.sign_out), { isLeaving = true }, enabled = !isWorking) { if (isWorking) Working() } },
                ))
                if (problem != null) Note(problem.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.destructive)
            }
            GroupedSection(rows = listOf { PlainRow(stringResource(R.string.privacy_policy), { browser.openUri(privacyPolicy) }) })
            GroupedSection(rows = listOf {
                PlainRow(stringResource(R.string.delete_account), { isDeleting = true }, color = Theme.colors.destructive, enabled = !isWorking)
            })
        }
    }
    if (isLeaving) SignOutDialog({ actions.onSignOut(it, false) }) { isLeaving = false }
    if (isDeleting) {
        ConfirmDialog(
            stringResource(R.string.delete_your_account), stringResource(R.string.your_games_questions_answers_and_rulebooks_are_deleted_here),
            stringResource(R.string.delete_account), actions.onDelete, { isDeleting = false },
        )
    }
    if (wouldLose != null) {
        ConfirmDialog(
            stringResource(R.string.some_changes_arent_in_your_account_yet), stringResource(R.string.this_device_couldnt_send_them_check_your_connection_and_try),
            stringResource(R.string.sign_out_and_lose_them), { actions.onSignOut(wouldLose, true) }, actions.onStay,
        )
    }
}

@Composable
private fun Working() = CircularProgressIndicator(Modifier.size(Theme.Size.icon), strokeWidth = Theme.spacing.xxs)

/** The value goes under its name when there is no room beside it. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Fact(name: String, value: String) = FlowRow(
    Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}.heightIn(min = Theme.Size.tapTarget).padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.m),
    Arrangement.SpaceBetween, Arrangement.Center,
) {
    Text(name, Modifier.padding(end = Theme.spacing.l), Theme.colors.label, style = Theme.type.row)
    Text(value, color = Theme.colors.secondaryLabel, style = Theme.type.row)
}

@Composable
private fun SignOutDialog(onSignOut: (SignOut) -> Unit, onClose: () -> Unit) = AlertDialog(
    onDismissRequest = onClose,
    title = { Text(stringResource(R.string.sign_out_question)) },
    text = { Text(stringResource(R.string.your_games_stay_in_your_account_sign_in_again_to_get_them_ba)) },
    confirmButton = {
        TextButton({ onClose(); onSignOut(SignOut.Here) }) { Text(stringResource(R.string.sign_out_on_this_device)) }
        TextButton({ onClose(); onSignOut(SignOut.Everywhere) }) { Text(stringResource(R.string.sign_out_everywhere), color = Theme.colors.destructive) }
    },
    dismissButton = { TextButton(onClose) { Text(stringResource(R.string.cancel)) } },
)

@Looks
@Composable
private fun AccountPreview() = AckshuallyTheme { AccountScreen("sam@example.com", true, false, null, null, "", AccountActions()) {} }

@Looks
@Composable
private fun FailedPreview() = AckshuallyTheme {
    AccountScreen("sam@example.com", false, false, words(R.string.couldnt_reach_the_server_check_your_connection_and_try_again), null, "", AccountActions()) {}
}

@Looks
@Composable
private fun LosingPreview() = AckshuallyTheme { AccountScreen("sam@example.com", false, false, null, SignOut.Here, "", AccountActions()) {} }

@Looks
@Composable
private fun SignOutPreview() = AckshuallyTheme { SignOutDialog({}) {} }
