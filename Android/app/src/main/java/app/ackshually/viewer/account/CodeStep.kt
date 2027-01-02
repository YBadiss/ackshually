package app.ackshually.viewer.account

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import app.ackshually.viewer.R
import app.ackshually.viewer.design.MainButton
import app.ackshually.viewer.design.Theme

private const val LENGTH = 6

/** Second step: the code from the email. The sixth digit sends it, once: each try counts. */
@Composable
fun CodeStep(email: String, isWorking: Boolean, onSignIn: (String) -> Unit, onResend: () -> Unit, onChangeEmail: () -> Unit) {
    var code by rememberSaveable { mutableStateOf("") }
    var sent by rememberSaveable { mutableStateOf("") }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    fun signIn() { if (code.length == LENGTH && !isWorking) onSignIn(code) }
    fun type(text: String) {
        code = text.filter { it in '0'..'9' }.take(LENGTH)
        if (code.length == LENGTH && code != sent) {
            sent = code
            signIn()
        }
    }
    Text(stringResource(R.string.enter_the_code_sent_to, email), color = Theme.colors.label, style = Theme.type.cardBody)
    OutlinedTextField(
        code, ::type, Modifier.fillMaxWidth().focusRequester(focus).semantics { contentType = ContentType.SmsOtpCode },
        label = { Text(stringResource(R.string.six_digit_code)) },
        supportingText = { Text(stringResource(R.string.nothing_after_a_minute_check_your_spam_and_that_you_joined_w)) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions { signIn() },
    )
    MainButton(stringResource(R.string.sign_in), ::signIn, enabled = code.length == LENGTH, isWorking = isWorking)
    TextButton({ code = ""; sent = ""; onResend() }, enabled = !isWorking) { Text(stringResource(R.string.send_a_new_code)) }
    TextButton(onChangeEmail, enabled = !isWorking) { Text(stringResource(R.string.use_another_email)) }
}
