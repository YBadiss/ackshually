package app.ackshually.viewer.account

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Meeple
import app.ackshually.viewer.design.Page
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words

class SignInActions(
    val sendCode: (email: String) -> Unit = {},
    val signIn: (code: String) -> Unit = {},
    val changeEmail: () -> Unit = {},
)

/** Signing in (S17): the email, then the 6-digit code sent to it. The whole app until someone is signed in. */
@Composable
fun SignInScreen(codeSentTo: String?, isWorking: Boolean, error: Words?, privacyPolicy: String, actions: SignInActions) {
    val browser = LocalUriHandler.current
    Surface(Modifier.fillMaxSize(), color = Theme.colors.groupedBackground) {
        Page(Modifier.safeDrawingPadding().verticalScroll(rememberScrollState())) {
            Column(Modifier.padding(Theme.spacing.xxl), Arrangement.spacedBy(Theme.spacing.xl)) {
                Meeple(Modifier.width(Theme.Size.meeple).align(Alignment.CenterHorizontally))
                if (codeSentTo == null) EmailStep(isWorking, actions.sendCode)
                else CodeStep(codeSentTo, isWorking, actions.signIn, onResend = { actions.sendCode(codeSentTo) }, actions.changeEmail)
                if (error != null) {
                    Text(error.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.destructive, style = Theme.type.rowValue)
                }
                TextButton({ browser.openUri(privacyPolicy) }, Modifier.align(Alignment.CenterHorizontally)) { Text(stringResource(R.string.privacy_policy)) }
            }
        }
    }
}

@Looks
@Composable
private fun EmailPreview() = AckshuallyTheme { SignInScreen(null, isWorking = false, error = null, privacyPolicy = "", SignInActions()) }

@Looks
@Composable
private fun CodePreview() = AckshuallyTheme {
    SignInScreen("sam@example.com", isWorking = false, error = words(R.string.wrong_or_expired_code_use_the_latest_email_or_get_a_new_one), privacyPolicy = "", SignInActions())
}
