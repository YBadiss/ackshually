package app.ackshually.viewer.app

import android.content.Context
import android.content.Intent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.BuildConfig
import app.ackshually.viewer.R
import app.ackshually.viewer.settings.AccountActions
import app.ackshually.viewer.settings.AccountScreen
import app.ackshually.viewer.settings.InvitesActions
import app.ackshually.viewer.settings.InvitesScreen
import app.ackshually.viewer.settings.SettingsScreen

@Composable
fun SettingsPage(model: AppModel) = SettingsScreen(
    model.appearance, model.account.signIn?.email.orEmpty(), model.invites.invitations != null, build(),
    model::choose, model::showAccount, { model.show(AppPage.Invites) }, model::back,
)

/** "Version 0.1 (1) · abc1234": [BuildConfig.COMMIT] is "dev" for one built by hand. */
@Composable
private fun build() = "${stringResource(R.string.version, "${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})")} · ${BuildConfig.COMMIT}"

@Composable
fun AccountPage(model: AppModel) {
    val account = model.account
    val actions = remember(model) { AccountActions(model::signOut, model::staySignedIn, model::deleteAccount) }
    AccountScreen(account.signIn?.email.orEmpty(), model.library.isSaved, model.isLeaving, account.error, model.wouldLose, PRIVACY_POLICY, actions, model::back)
}

@Composable
fun InvitesPage(model: AppModel) {
    val invites = model.invites
    val context = LocalContext.current
    val actions = remember(model, context) { InvitesActions({ model.invite() }, { context.share(it.url) }, { model.cancel(it) }) }
    val made = invites.toShare
    LaunchedEffect(made) {
        if (made != null) {
            invites.shared()
            context.share(made.url)
        }
    }
    InvitesScreen(invites.invitations ?: return, invites.isWorking, invites.canInvite, invites.problem, actions, model::back)
}

private fun Context.share(link: String) = startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, link), null))
