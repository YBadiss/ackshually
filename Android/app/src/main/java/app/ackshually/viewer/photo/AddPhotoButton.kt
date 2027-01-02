package app.ackshually.viewer.photo

import android.content.ActivityNotFoundException
import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.core.content.FileProvider
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import java.io.File

/** Pictures come from the phone; [remove] takes one by its id. */
class PhotoActions(val add: (List<Uri>) -> Unit = {}, val remove: (String) -> Unit = {})

/** Adds photos to the next question, as many as it can have: the phone's own camera, or its photo picker. */
@Composable
fun AddPhotoButton(waiting: Int, enabled: Boolean, actions: PhotoActions, modifier: Modifier = Modifier, color: Color = Theme.colors.secondaryLabel) {
    val context = LocalContext.current
    val room = PhotoFiles.MOST - waiting
    var isOpen by remember { mutableStateOf(false) }
    val take = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { isTaken -> if (isTaken) actions.add(listOf(cameraPicture(context))) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(PhotoFiles.MOST)) { actions.add(it.take(room)) }
    Box(modifier, Alignment.Center) {
        IconButton({ isOpen = true }, enabled = enabled && room > 0) { Symbol(R.drawable.camera, stringResource(R.string.add_a_photo), tint = color) }
        DropdownMenu(isOpen, { isOpen = false }) {
            DropdownMenuItem(
                { Text(stringResource(R.string.take_a_photo)) },
                {
                    isOpen = false
                    try {
                        take.launch(cameraPicture(context))
                    } catch (_: ActivityNotFoundException) {
                        // A tablet without a camera app.
                    }
                },
                leadingIcon = { Symbol(R.drawable.camera, null) },
            )
            DropdownMenuItem(
                { Text(stringResource(R.string.choose_a_photo)) },
                { isOpen = false; pick.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly)) },
                leadingIcon = { Symbol(R.drawable.picture, null) },
            )
        }
    }
}

/** As in the manifest. */
fun cameraAuthority(context: Context) = "${context.packageName}.camera"

/** Where the camera writes: always the same file, as it's copied at once. */
private fun cameraPicture(context: Context): Uri {
    val file = File(context.cacheDir, "camera/photo.jpg").also { it.parentFile?.mkdirs() }
    return FileProvider.getUriForFile(context, cameraAuthority(context), file)
}
