package app.ackshually.viewer.reading

import app.ackshually.viewer.library.Book
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import app.ackshually.viewer.server.json
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.decodeFromJsonElement

/** What is left before the books in play can be asked about: a book is read once, before its first question (S2). */
sealed interface BookReading {
    /** [seconds] left, about. [scans]: pages without text, and how many are done. */
    data class Reading(val pages: Int, val seconds: Int, val scans: Int = 0, val scansDone: Int = 0) : BookReading
    data class Failed(val book: Book) : BookReading
}

@Serializable
private data class BookStatus(val reading: Progress? = null, val ocr: Scans? = null) {
    @Serializable
    data class Progress(val state: String, val pages: Int = 0, val seconds: Double = 0.0)

    @Serializable
    data class Scans(val pages: Int = 0, val done: Int = 0)
}

/** A book the account doesn't have isn't waited for: asking says what's wrong. */
private suspend fun Server.statusOf(book: Book): BookStatus = try {
    json.decodeFromJsonElement(get("/v1/rulebooks/${book.id}"))
} catch (e: ServerError) {
    if (e.status == 404) BookStatus() else throw e
}

/** Null when they can all be asked about. */
suspend fun Server.readingOf(books: List<Book>): BookReading? = coroutineScope {
    val left = books.map { b -> async { b to statusOf(b) } }.awaitAll()
        .filter { (_, s) -> s.reading != null && s.reading.state != "ready" }
    left.firstOrNull { (_, s) -> s.reading?.state == "failed" }?.let { (book, _) -> return@coroutineScope BookReading.Failed(book) }
    if (left.isEmpty()) return@coroutineScope null
    BookReading.Reading(
        pages = left.sumOf { (_, s) -> s.reading?.pages ?: 0 },
        seconds = left.maxOf { (_, s) -> s.reading?.seconds ?: 0.0 }.toInt(),
        scans = left.sumOf { (_, s) -> s.ocr?.pages ?: 0 },
        scansDone = left.sumOf { (_, s) -> s.ocr?.done ?: 0 },
    )
}

suspend fun Server.readAgain(book: Book) {
    post("/v1/rulebooks/${book.id}/read", JsonObject(emptyMap()))
}
