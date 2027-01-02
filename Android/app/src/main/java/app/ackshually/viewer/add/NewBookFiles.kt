package app.ackshually.viewer.add

import android.content.ContentResolver
import android.net.Uri
import android.provider.OpenableColumns
import app.ackshually.viewer.server.Server
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** A PDF someone picked or shared. */
interface PickedFile {
    /** As the phone shows it. */
    suspend fun name(): String

    /** Ours to send, and again if need be: a shared file can be taken back. */
    suspend fun copy(): File
}

/** What is only needed while adding: copies of the picked PDFs, and the first pages of those found. */
class NewBookFiles(private val folder: File, private val server: Server, private val resolver: ContentResolver) {
    fun picked(file: Uri) = object : PickedFile {
        override suspend fun name() = name(file)
        override suspend fun copy() = copy(file)
    }

    /** Pages just scanned. The scanner leaves its PDF with us. */
    fun scanned(file: Uri, title: String) = object : PickedFile {
        init {
            file.path?.let { scans += File(it) }
        }

        override suspend fun name() = title
        override suspend fun copy() = copy(file)
    }

    private val scans = mutableListOf<File>()

    private suspend fun name(of: Uri): String = withContext(Dispatchers.IO) {
        val named = try {
            resolver.query(of, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
        } catch (_: RuntimeException) {
            null // Another app's provider: anything can go wrong there.
        }
        named ?: of.lastPathSegment?.substringAfterLast('/') ?: "PDF"
    }

    private suspend fun copy(of: Uri): File = withContext(Dispatchers.IO) {
        folder.mkdirs()
        val file = File(folder, "${UUID.randomUUID()}.pdf")
        try {
            (resolver.openInputStream(of) ?: throw IOException("Nothing there")).use { from -> file.outputStream().use(from::copyTo) }
        } catch (e: RuntimeException) {
            throw IOException(e)
        }
        file
    }

    /** The first page of a rulebook that was found: a JPEG. */
    suspend fun firstPage(found: String, isLarge: Boolean): File = withContext(Dispatchers.IO) {
        val size = if (isLarge) 1 else 0
        File(folder, "$found-$size.jpg").also { if (!it.exists()) server.download("/v1/rulebooks/found/$found/$size", it) }
    }

    suspend fun clear() {
        val old = scans.toList()
        scans.clear()
        withContext(Dispatchers.IO) {
            old.forEach(File::delete)
            folder.deleteRecursively()
        }
    }
}
