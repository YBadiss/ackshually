package app.ackshually.viewer.app

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Dp
import app.ackshually.viewer.add.Found
import app.ackshually.viewer.add.NewBookFiles
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.library.GameCover
import app.ackshually.viewer.rulebook.BookFiles
import app.ackshually.viewer.rulebook.pictureFrom
import app.ackshually.viewer.server.ServerError
import java.io.File
import java.io.IOException

/** A rulebook's first page; [book]: null while it has no id. */
@Composable
fun BookCover(book: String?, files: BookFiles) = GameCover(picture(book, Theme.Size.coverWidth) { files.cover(it) })

@Composable
fun FoundCover(book: Found, files: NewBookFiles) = GameCover(picture(book.id, Theme.Size.coverWidth) { files.firstPage(it, isLarge = false) })

@Composable
fun foundPage(book: Found, files: NewBookFiles, isLarge: Boolean): ImageBitmap? = picture(book.id, LocalWindowInfo.current.containerDpSize.width) { files.firstPage(it, isLarge) }

/** Null until it's here, or when it can't be had. */
@Composable
private fun picture(id: String?, width: Dp, file: suspend (String) -> File): ImageBitmap? {
    val pixels = with(LocalDensity.current) { width.roundToPx() }
    val picture by produceState<ImageBitmap?>(null, id) {
        value = try {
            id?.let { pictureFrom(file(it), pixels) }
        } catch (_: IOException) {
            null
        } catch (_: ServerError) {
            null
        }
    }
    return picture
}
