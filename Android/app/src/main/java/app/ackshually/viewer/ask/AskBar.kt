package app.ackshually.viewer.ask

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.photo.AddPhotoButton
import app.ackshually.viewer.photo.PhotoActions
import app.ackshually.viewer.photo.WaitingPhotos

/** How to ask in Rules (S3): the camera, the words, and the button that sends them. Photos wait in it. Grey while a book is being read. */
@Composable
fun AskBar(text: String, onText: (String) -> Unit, photos: List<String>, photoActions: PhotoActions, isReading: Boolean, onSend: () -> Unit, modifier: Modifier = Modifier) {
    val focus = LocalFocusManager.current
    val prompt = stringResource(if (isReading) R.string.reading_the_rules else R.string.ask_a_question)
    val canSend = text.isNotBlank() && !isReading
    fun send() {
        if (!canSend) return
        focus.clearFocus()
        onSend()
    }
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(Theme.Size.askBar / 2)).background(Theme.colors.fieldFill)) {
        if (photos.isNotEmpty()) WaitingPhotos(photos, photoActions.remove, Modifier.padding(start = Theme.spacing.xl, top = Theme.spacing.l))
        Row(verticalAlignment = Alignment.Bottom) {
            AddPhotoButton(photos.size, !isReading, photoActions, Modifier.heightIn(min = Theme.Size.askBar))
            BasicTextField(
                text, onText,
                Modifier.weight(1f).semantics { contentDescription = prompt }.onPreviewKeyEvent { key ->
                    // A real keyboard: Enter sends, Shift+Enter is a new line.
                    val isEnter = key.key == Key.Enter && !key.isShiftPressed
                    if (isEnter && key.type == KeyEventType.KeyDown) send()
                    isEnter
                },
                enabled = !isReading,
                textStyle = Theme.type.field.copy(color = Theme.colors.label),
                keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Send),
                keyboardActions = KeyboardActions { send() },
                maxLines = 4,
                cursorBrush = SolidColor(Theme.colors.tint),
            ) { field ->
                Box(Modifier.heightIn(min = Theme.Size.askBar).padding(vertical = Theme.spacing.l), Alignment.CenterStart) {
                    if (text.isEmpty()) Text(prompt, color = Theme.colors.secondaryLabel, style = Theme.type.field, maxLines = 1)
                    field()
                }
            }
            SendButton(canSend, ::send)
        }
    }
}

@Composable
private fun SendButton(enabled: Boolean, onClick: () -> Unit) =
    Box(Modifier.size(Theme.Size.askBar).clip(CircleShape).clickable(enabled, role = Role.Button, onClick = onClick), Alignment.Center) {
        Box(Modifier.size(Theme.Size.sendButton).background(if (enabled) Theme.Fixed.recordButton else Theme.colors.separator, CircleShape), Alignment.Center) {
            Symbol(R.drawable.send, stringResource(R.string.send), tint = if (enabled) Theme.Fixed.onCover else Theme.colors.secondaryLabel)
        }
    }

@Looks
@Composable
private fun AskBarPreview() = AckshuallyTheme {
    Column(Modifier.background(Theme.colors.sheet).padding(Theme.spacing.xl)) {
        AskBar("", {}, emptyList(), PhotoActions(), isReading = false, {})
        AskBar("Can I move twice?", {}, listOf("a", "b"), PhotoActions(), isReading = false, {}, Modifier.padding(vertical = Theme.spacing.m))
        AskBar("", {}, emptyList(), PhotoActions(), isReading = true, {})
    }
}
