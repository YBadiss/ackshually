package app.ackshually.viewer.account

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import app.ackshually.viewer.R
import app.ackshually.viewer.design.MainButton
import app.ackshually.viewer.design.Theme

/** First step: which email. */
@Composable
fun EmailStep(isWorking: Boolean, onSend: (String) -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    val canSend = '@' in email && !isWorking
    fun send() { if (canSend) onSend(email) }
    Text(stringResource(R.string.win_the_rules_argument_without_leaving_the_table_we_quote_th), color = Theme.colors.label, style = Theme.type.cardBody)
    OutlinedTextField(
        email, { email = it }, Modifier.fillMaxWidth().semantics { contentType = ContentType.EmailAddress },
        label = { Text(stringResource(R.string.email)) },
        supportingText = { Text(stringResource(R.string.well_email_you_a_6_digit_code_new_here_ask_a_friend_for_an_i)) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Send),
        keyboardActions = KeyboardActions { send() },
    )
    MainButton(stringResource(R.string.send_code), ::send, enabled = canSend, isWorking = isWorking)
}
