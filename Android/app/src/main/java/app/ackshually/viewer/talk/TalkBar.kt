package app.ackshually.viewer.talk

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.photo.AddPhotoButton
import app.ackshually.viewer.photo.PhotoActions
import app.ackshually.viewer.photo.WaitingPhotos

/** The big microphone in the middle and a small camera beside it, or under it in landscape. Photos wait above for the next question. */
@Composable
fun TalkBar(content: TalkContent, photos: List<String>, level: () -> Float, actions: TalkActions, photoActions: PhotoActions, modifier: Modifier = Modifier, isVertical: Boolean = false) {
    val isReading = content is TalkContent.Reading
    val isListening = content is TalkContent.Listening
    Column(modifier, Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterHorizontally) {
        if (photos.isNotEmpty()) WaitingPhotos(photos, photoActions.remove.takeUnless { isListening })
        val dim = Modifier.alpha(if (isReading) 0.4f else 1f)
        val camera = @Composable {
            AddPhotoButton(photos.size, !isReading && !isListening, photoActions, Modifier.size(Theme.Size.askBar).background(Theme.Fixed.onCover.copy(alpha = 0.15f), CircleShape), Theme.Fixed.onCover)
        }
        val microphone = @Composable { TalkButton(content.face, !isReading, level, actions) }
        if (isVertical) Column(dim, Arrangement.spacedBy(Theme.spacing.xl), Alignment.CenterHorizontally) { microphone(); camera() }
        else Row(dim.fillMaxWidth(), Arrangement.spacedBy(Theme.spacing.xxl), Alignment.CenterVertically) {
            Box(Modifier.weight(1f), Alignment.CenterEnd) { camera() }
            microphone()
            // As wide as the camera's side: the microphone is in the middle.
            Box(Modifier.weight(1f))
        }
    }
}
