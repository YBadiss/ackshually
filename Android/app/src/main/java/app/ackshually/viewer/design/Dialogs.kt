package app.ackshually.viewer.design

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.TextFieldValue
import app.ackshually.viewer.R

/** "Are you sure?" [confirm]: the button that does it. */
@Composable
fun ConfirmDialog(title: String, text: String, confirm: String, onConfirm: () -> Unit, onClose: () -> Unit, isDestructive: Boolean = true) = AlertDialog(
    onDismissRequest = onClose,
    title = { Text(title) },
    text = { Text(text) },
    confirmButton = {
        TextButton({ onClose(); onConfirm() }) { Text(confirm, color = if (isDestructive) Theme.colors.destructive else Theme.colors.tint) }
    },
    dismissButton = { TextButton(onClose) { Text(stringResource(R.string.cancel)) } },
)

/** A new name, starting from the one it has, ready to be typed over. */
@Composable
fun NameDialog(title: String, name: String, onRename: (String) -> Unit, onClose: () -> Unit) {
    var typed by remember { mutableStateOf(TextFieldValue(name, TextRange(0, name.length))) }
    val focus = remember { FocusRequester() }
    fun done() {
        if (typed.text.isBlank()) return
        onClose()
        onRename(typed.text)
    }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = {
            OutlinedTextField(
                typed, { typed = it }, Modifier.fillMaxWidth().focusRequester(focus), label = { Text(stringResource(R.string.name)) }, singleLine = true,
                keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Done), keyboardActions = KeyboardActions { done() },
            )
            LaunchedEffect(Unit) { focus.requestFocus() }
        },
        confirmButton = { TextButton(::done, enabled = typed.text.isNotBlank()) { Text(stringResource(R.string.rename)) } },
        dismissButton = { TextButton(onClose) { Text(stringResource(R.string.cancel)) } },
    )
}

/** One of [choices]; a tap chooses it and closes. */
@Composable
fun <T> ChoiceDialog(title: String, choices: List<T>, chosen: T?, name: @Composable (T) -> String, onChoose: (T) -> Unit, onClose: () -> Unit) = AlertDialog(
    onDismissRequest = onClose,
    title = { Text(title) },
    text = {
        Column(Modifier.selectableGroup().verticalScroll(rememberScrollState())) {
            choices.forEach { choice ->
                Row(
                    Modifier.fillMaxWidth().heightIn(min = Theme.Size.tapTarget).selectable(choice == chosen, role = Role.RadioButton) { onClose(); onChoose(choice) },
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(name(choice), Modifier.weight(1f), Theme.colors.label, style = Theme.type.row)
                    if (choice == chosen) Symbol(R.drawable.check, null, tint = Theme.colors.tint)
                }
            }
        }
    },
    confirmButton = { TextButton(onClose) { Text(stringResource(R.string.cancel)) } },
)

@Looks
@Composable
private fun NamePreview() = AckshuallyTheme { NameDialog(stringResource(R.string.rename_game), "Root", {}, {}) }

@Looks
@Composable
private fun ChoicePreview() = AckshuallyTheme { ChoiceDialog(stringResource(R.string.language), listOf("English", "Français", "Deutsch"), "Français", { it }, {}, {}) }
