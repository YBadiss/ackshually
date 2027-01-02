package app.ackshually.viewer.photo

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.net.Uri
import androidx.core.graphics.createBitmap
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import kotlin.math.roundToInt
import kotlin.math.sqrt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

fun interface PhotoSource {
    /** A JPEG. */
    suspend fun read(id: String): ByteArray
}

/**
 * The photos that go with questions (`docs/decisions/2026-12-30-photos-in-questions.md`): made small here, sent inside the
 * question, and kept by the server once there is an answer. A photo's id is the SHA-256 of its JPEG, as on the server.
 */
class PhotoFiles(private val folder: File, private val server: Server, private val resolver: ContentResolver, private val cameraAuthority: String) : PhotoSource {
    /** Small and upright, without what the camera wrote in it (the place, the date): only its pixels are kept. Null: it isn't a picture. */
    suspend fun add(picture: Uri): String? = withContext(Dispatchers.IO) {
        val jpeg = try {
            jpeg(draw(picture))
        } catch (_: IOException) {
            null
        } finally {
            // The camera's own copy still says where and when.
            if (picture.authority == cameraAuthority) resolver.delete(picture, null, null)
        } ?: return@withContext null
        val id = MessageDigest.getInstance("SHA-256").digest(jpeg).joinToString("") { "%02x".format(it) }
        folder.mkdirs()
        file(id).writeBytes(jpeg)
        id
    }

    /** One asked on another device comes from the server. */
    suspend fun get(id: String): File = withContext(Dispatchers.IO) { file(id).also { if (!it.exists()) server.download("/v1/photos/$id", it) } }

    override suspend fun read(id: String): ByteArray = try {
        get(id).let { withContext(Dispatchers.IO) { it.readBytes() } }
    } catch (e: ServerError) {
        throw IOException(e)
    }

    suspend fun clear() = withContext(Dispatchers.IO) { folder.deleteRecursively() }

    private fun file(id: String) = File(folder, "$id.jpg")

    private fun draw(picture: Uri): Bitmap {
        val read = ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, picture)) { decoder, info, _ ->
            val scale = scaleOf(info.size.width, info.size.height)
            decoder.setTargetSize((info.size.width * scale).roundToInt().coerceAtLeast(1), (info.size.height * scale).roundToInt().coerceAtLeast(1))
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
        if (!read.hasAlpha()) return read
        // See-through parts would turn black.
        return createBitmap(read.width, read.height).also {
            Canvas(it).apply { drawColor(Color.WHITE); drawBitmap(read, 0f, 0f, null) }
        }
    }

    private fun jpeg(picture: Bitmap): ByteArray? = QUALITIES.firstNotNullOfOrNull { quality ->
        ByteArrayOutputStream().also { picture.compress(Bitmap.CompressFormat.JPEG, quality, it) }.toByteArray().takeIf { it.size <= MAX_BYTES }
    }

    companion object {
        /** How many a question can have. */
        const val MOST = 4

        /** The most the model sees of a picture, in pixels. */
        private const val LONGEST_SIDE = 2576f
        private const val MOST_PIXELS = 3_600_000f

        /** Under the server's limit (`Server/src/photos.ts`). */
        private const val MAX_BYTES = 1_350_000
        private val QUALITIES = listOf(75, 50, 25)

        fun scaleOf(width: Int, height: Int): Float = minOf(1f, LONGEST_SIDE / maxOf(width, height), sqrt(MOST_PIXELS / (width.toFloat() * height)))
    }
}
