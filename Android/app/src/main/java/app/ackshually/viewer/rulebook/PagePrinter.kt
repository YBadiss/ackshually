package app.ackshually.viewer.rulebook

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.ui.geometry.Rect
import androidx.core.graphics.createBitmap
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Draws pages from the PDFs, one at a time: Android's renderer can't do two. Until a PDF is here, its pages wait. */
class PagePrinter(books: List<String>, files: BookFiles, scope: CoroutineScope) {
    private val oneAtATime = Dispatchers.IO.limitedParallelism(1)
    private val open = mutableMapOf<String, PdfRenderer>()
    private var isClosed = false

    /** Null: it can't be had now, and the server's pictures do. */
    private val pdfs = books.associateWith { id ->
        scope.async {
            try {
                files.pdf(id)
            } catch (_: IOException) {
                null
            } catch (_: ServerError) {
                null
            }
        }
    }

    /** [part] of a page, in shares of it, [width] by [height] pixels. */
    suspend fun print(book: String, page: Int, part: Rect, width: Int, height: Int): Bitmap? {
        val file = pdfs[book]?.await() ?: return null
        return withContext(oneAtATime) {
            if (isClosed) return@withContext null
            try {
                val pdf = open.getOrPut(book) { PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)) }
                pdf.openPage(page - 1).use { sheet ->
                    val picture = createBitmap(width, height).apply { eraseColor(Color.WHITE) }
                    val placed = Matrix().apply {
                        setScale(width / (part.width * sheet.width), height / (part.height * sheet.height))
                        postTranslate(-part.left / part.width * width, -part.top / part.height * height)
                    }
                    sheet.render(picture, null, placed, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    picture
                }
            } catch (_: IOException) {
                null
            } catch (_: SecurityException) {
                null // Locked with a password.
            }
        }
    }

    /** After the page being drawn. */
    fun close() {
        CoroutineScope(oneAtATime).launch {
            isClosed = true
            open.values.forEach(PdfRenderer::close)
            open.clear()
        }
    }
}
