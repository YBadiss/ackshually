package app.ackshually.viewer.photo

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** A photo by its id, read about this many pixels wide; null while it's out of reach, as in previews. */
val LocalPhotos = staticCompositionLocalOf<suspend (id: String, width: Int) -> ImageBitmap?> { { _, _ -> null } }

private const val SMALL = 256
private const val WHOLE = 1600

/** A question's photos, small and square: the first, and how many there are. A tap shows them whole. */
@Composable
fun QuestionPhoto(photos: List<String>, modifier: Modifier = Modifier) {
    var isOpen by remember { mutableStateOf(false) }
    val name = if (photos.size > 1) stringResource(R.string.your_photos, photos.size) else stringResource(R.string.your_photo)
    Box(
        modifier.aspectRatio(1f).clip(RoundedCornerShape(Theme.radius.largeCover)).background(Theme.colors.fieldFill)
            .clickable(role = Role.Button) { isOpen = true }.semantics { contentDescription = name },
    ) {
        Photo(photos.first(), SMALL, ContentScale.Crop)
        if (photos.size > 1) {
            Text(
                photos.size.toString(),
                Modifier.align(Alignment.BottomEnd).padding(Theme.spacing.xxs).background(Theme.Fixed.scrim, CircleShape).padding(horizontal = Theme.spacing.s),
                Theme.Fixed.onCover, style = Theme.type.footnote,
            )
        }
    }
    if (isOpen) PhotoPage(photos) { isOpen = false }
}

@Composable
private fun Photo(id: String, width: Int, scale: ContentScale) {
    val load = LocalPhotos.current
    val picture by produceState<ImageBitmap?>(null, id) { value = load(id, width) }
    picture?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = scale) }
}

/** The photos whole, one beside the other. */
@Composable
private fun PhotoPage(photos: List<String>, onClose: () -> Unit) = Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false)) {
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        HorizontalPager(rememberPagerState { photos.size }, Modifier.fillMaxSize()) { Photo(photos[it], WHOLE, ContentScale.Fit) }
        IconButton(onClose, Modifier.align(Alignment.TopEnd).padding(Theme.spacing.m).background(Theme.Fixed.scrim, CircleShape)) {
            Symbol(R.drawable.close, stringResource(R.string.close), tint = Theme.Fixed.onCover)
        }
    }
}

/** The photos that go with the next question, each with its ✕ (none while it listens). */
@Composable
fun WaitingPhotos(photos: List<String>, onRemove: ((String) -> Unit)?, modifier: Modifier = Modifier) =
    Row(modifier, Arrangement.spacedBy(Theme.spacing.m)) {
        photos.forEach { photo ->
            Box {
                QuestionPhoto(listOf(photo), Modifier.width(Theme.Size.waitingPhoto))
                // All of its corner is for the finger, not only the ✕.
                if (onRemove != null) Box(Modifier.align(Alignment.TopEnd).size(Theme.Size.removePhoto).clickable(role = Role.Button) { onRemove(photo) }, Alignment.TopEnd) {
                    Box(Modifier.padding(Theme.spacing.xxs).background(Theme.Fixed.scrim, CircleShape).padding(Theme.spacing.xxs)) {
                        Symbol(R.drawable.close, stringResource(R.string.remove_photo), tint = Theme.Fixed.onCover, size = Theme.Size.smallIcon)
                    }
                }
            }
        }
    }

@Looks
@Composable
private fun PhotosPreview() = AckshuallyTheme {
    Row(Modifier.background(Theme.colors.sheet).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xl)) {
        QuestionPhoto(listOf("a", "b", "c"), Modifier.width(Theme.Size.tapTarget))
        WaitingPhotos(listOf("a", "b"), {})
    }
}
