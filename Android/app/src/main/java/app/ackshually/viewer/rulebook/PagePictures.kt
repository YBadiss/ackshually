package app.ackshually.viewer.rulebook

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import app.ackshually.viewer.server.ServerError
import java.io.File
import java.io.IOException
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext

/**
 * What the rulebook's pages look like, in three steps so that none is ever blank for long: the server's small picture of the
 * pages around; the sharp page, drawn by the phone, for those on screen; and when zoomed in, the part that is on screen.
 */
class PagePictures(val shelf: Shelf, private val files: BookFiles, private val scope: CoroutineScope) {
    /** A part of a page. [part]: in shares of it. */
    class Detail(val picture: ImageBitmap, val part: Rect)

    private val small = mutableStateMapOf<Int, ImageBitmap>()
    private val sharp = mutableStateMapOf<Int, ImageBitmap>()
    private val details = mutableStateMapOf<Int, Detail>()
    private val loading = mutableMapOf<Int, Job>()
    private val atOnce = Semaphore(4)
    private val pdfs = PagePrinter(shelf.books.map { it.id }, files, scope)

    fun of(page: Int): ImageBitmap? = sharp[page] ?: small[page]

    fun detail(page: Int): Detail? = details[page]

    /** The small pictures around [visible], the closest first; those far away are let go. */
    fun near(visible: IntRange) {
        val around = (visible.first - AROUND).coerceAtLeast(1)..(visible.last + AROUND).coerceAtMost(shelf.pages.size)
        small.keys.filter { it !in around }.forEach(small::remove)
        loading.keys.filter { it !in around }.forEach { loading.remove(it)?.cancel() }
        val middle = (visible.first + visible.last) / 2
        for (page in around.sortedBy { abs(it - middle) }) {
            if (page in small || page in loading) continue
            loading[page] = scope.launch {
                atOnce.withPermit { smallPicture(page) }?.let { small[page] = it }
                loading.remove(page)
            }
        }
    }

    /** The pages on screen, and the next ones, as sharp as the screen. */
    suspend fun sharpen(visible: IntRange, width: Int) {
        val around = (visible.first - 1).coerceAtLeast(1)..(visible.last + 1).coerceAtMost(shelf.pages.size)
        sharp.keys.filter { it !in around }.forEach(sharp::remove)
        for (page in around.sortedBy { if (it in visible) 0 else 1 }) {
            if (sharp[page]?.width == width) continue
            print(page, FULL, Size(width.toFloat(), width * shelf.pages[page - 1].ratio))?.let { sharp[page] = it }
        }
    }

    /** What is on screen now, when it's bigger than the sharp page. */
    suspend fun detail(layout: PageLayout, camera: Camera) {
        if (camera.zoom < DETAIL_FROM) return details.clear()
        val visible = layout.visiblePages(camera)
        details.keys.filter { it !in visible }.forEach(details::remove)
        for (page in visible) {
            val frame = layout.frame(page, camera)
            val shown = frame.intersect(Rect(0f, 0f, layout.screen.width, layout.screen.height))
            if (shown.width < 1 || shown.height < 1) continue
            val part = Rect((shown.left - frame.left) / frame.width, (shown.top - frame.top) / frame.height, (shown.right - frame.left) / frame.width, (shown.bottom - frame.top) / frame.height)
            print(page, part, shown.size)?.let { details[page] = Detail(it, part) }
        }
    }

    fun close() = pdfs.close()

    private suspend fun print(page: Int, part: Rect, size: Size): ImageBitmap? =
        shelf.locate(page)?.let { pdfs.print(it.book.id, it.page, part, size.width.roundToInt(), size.height.roundToInt()) }?.asImageBitmap()

    private suspend fun smallPicture(page: Int): ImageBitmap? {
        val place = shelf.locate(page) ?: return null
        return try {
            pictureFrom(files.picture(place.book.id, place.page), SMALL_WIDTH)
        } catch (_: IOException) {
            null
        } catch (_: ServerError) {
            null
        }
    }

    private companion object {
        const val AROUND = 12
        const val SMALL_WIDTH = 500
        const val DETAIL_FROM = 1.2f
        val FULL = Rect(0f, 0f, 1f, 1f)
    }
}

/** A JPEG, read about [width] wide. Null when it isn't one. */
suspend fun pictureFrom(file: File, width: Int): ImageBitmap? = withContext(Dispatchers.IO) {
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, size)
    val options = BitmapFactory.Options().apply {
        inSampleSize = (size.outWidth / width).coerceAtLeast(1)
        inPreferredConfig = Bitmap.Config.RGB_565
    }
    BitmapFactory.decodeFile(file.path, options)?.asImageBitmap()
}
