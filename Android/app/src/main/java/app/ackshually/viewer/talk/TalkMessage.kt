package app.ackshually.viewer.talk

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import app.ackshually.viewer.R
import app.ackshually.viewer.ask.Question
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.read
import app.ackshually.viewer.photo.QuestionPhoto

/** The words in the bubble, and what can be done with them, which stays in view while long words scroll. */
@Composable
fun TalkMessage(content: TalkContent, suggestions: List<String>, actions: TalkActions) = Column {
    // A new message starts from its top.
    key(content::class, (content as? TalkContent.Answered)?.answer) {
        Column(Modifier.weight(1f, fill = false).fillMaxWidth().verticalScroll(rememberScrollState()), Arrangement.spacedBy(Theme.spacing.m)) {
            when (content) {
                is TalkContent.Reading -> {
                    Says(content.says.read())
                    Note(content.details.map { it.read() }.joinToString(" "))
                }
                is TalkContent.Ready -> {
                    Says(stringResource(R.string.what_are_we_arguing_about))
                    Note(content.note?.read() ?: stringResource(R.string.hold_the_mic_or_tap_it))
                    suggestions.forEach { q -> FilledTonalButton({ actions.send(q) }, Modifier.fillMaxWidth()) { Text(q, Modifier.fillMaxWidth()) } }
                }
                is TalkContent.Listening -> {
                    // Not by TalkBack: the microphone would hear it.
                    Says(stringResource(R.string.go_on_im_listening), isAnnounced = false)
                    Note(stringResource(if (content.isTapped) R.string.tap_to_ask else R.string.let_go_to_ask))
                }
                is TalkContent.Checking -> {
                    content.question?.let { Asked(it) }
                    Says(content.line.read())
                }
                is TalkContent.Answered -> {
                    Asked(content.question)
                    // The meeple says it.
                    Says(content.answer, isAnnounced = false)
                    content.note?.let { Note(it.read()) }
                }
                is TalkContent.Failed -> {
                    content.question?.let { Asked(it) }
                    Says(content.why.read())
                }
            }
        }
    }
    Actions(content, actions)
}

/** Hear it or hush it, or what fixes a failure. */
@Composable
private fun ColumnScope.Actions(content: TalkContent, actions: TalkActions) {
    when {
        content is TalkContent.Answered -> IconButton(actions.toggleVoice, Modifier.align(Alignment.End)) {
            if (content.isTalking) Symbol(R.drawable.hush, stringResource(R.string.hush), tint = Theme.colors.tint)
            else Symbol(R.drawable.say, stringResource(R.string.say_it), tint = Theme.colors.tint)
        }
        content is TalkContent.Failed && content.isAboutMicrophone -> Button(actions.openSettings) { Text(stringResource(R.string.open_phone_settings)) }
        (content is TalkContent.Failed && content.question != null) || (content is TalkContent.Reading && content.hasFailed) ->
            Button(actions.retry) { Text(stringResource(R.string.try_again)) }
    }
}

@Composable
private fun Says(text: String, isAnnounced: Boolean = true) = Text(text, if (isAnnounced) Modifier.semantics { liveRegion = LiveRegionMode.Polite } else Modifier, Theme.colors.label, style = Theme.type.says)

@Composable
private fun Note(text: String) = Text(text, color = Theme.colors.secondaryLabel, style = Theme.type.question)

@Composable
private fun Asked(question: Question) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.m), Alignment.CenterVertically) {
    if (question.photos.isNotEmpty()) QuestionPhoto(question.photos, Modifier.width(Theme.Size.tapTarget))
    val spoken = stringResource(R.string.you_asked, question.text)
    Text(
        question.text, Modifier.weight(1f).semantics { contentDescription = spoken }, Theme.colors.secondaryLabel,
        style = Theme.type.question, maxLines = 3, overflow = TextOverflow.Ellipsis,
    )
}
