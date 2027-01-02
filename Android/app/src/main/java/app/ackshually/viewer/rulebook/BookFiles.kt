package app.ackshually.viewer.rulebook

import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.json
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.jsonObject

/** The rulebooks' files, fetched once: each page's picture, its size, and the PDF. */
class BookFiles(private val folder: File, private val server: Server) {
    /** One fetch per file, whoever asks. */
    private val fetching = ConcurrentHashMap<String, Mutex>()

    suspend fun pages(book: String): List<PageSize> = withContext(Dispatchers.IO) {
        val sizes = json.decodeFromJsonElement<Sizes>(json.parseToJsonElement(file("$book/pages.json", "/v1/rulebooks/$book/pages").readText()).jsonObject)
        sizes.pages.map { PageSize(it.w, it.h) }
    }

    /** A JPEG, 1000 pixels wide. */
    suspend fun picture(book: String, page: Int): File = file("$book/$page.jpg", "/v1/rulebooks/$book/pages/$page")

    /** The first page, small. */
    suspend fun cover(book: String): File = picture(book, 0)

    suspend fun pdf(book: String): File = file("$book/book.pdf", "/v1/rulebooks/$book/pdf")

    /** Books no game has any more. */
    suspend fun keepOnly(books: Set<String>) = withContext(Dispatchers.IO) { folder.listFiles().orEmpty().filter { it.name !in books }.forEach { it.deleteRecursively() } }

    suspend fun clear() = withContext(Dispatchers.IO) { folder.deleteRecursively() }

    private suspend fun file(name: String, path: String): File = withContext(Dispatchers.IO) {
        val file = File(folder, name)
        if (!file.exists()) fetching.getOrPut(name) { Mutex() }.withLock { if (!file.exists()) server.download(path, file) }
        file
    }

    @Serializable
    private data class Sizes(val pages: List<Size>) {
        @Serializable
        data class Size(val w: Float, val h: Float)
    }
}
