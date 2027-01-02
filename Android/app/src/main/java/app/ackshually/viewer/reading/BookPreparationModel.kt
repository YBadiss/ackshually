package app.ackshually.viewer.reading

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.ackshually.viewer.library.Book
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.ServerError
import java.io.IOException
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay

/** Follows the reading of the books in play until they can be asked about (S2). */
class BookPreparationModel(private val server: Server, private val books: List<Book>) {
    var reading by mutableStateOf<BookReading?>(null)
        private set
    /** How many lines the meeple has said. */
    var line by mutableIntStateOf(0)
        private set
    private var looks = 0

    /** Looks every few seconds, until there is nothing left to read or a book couldn't be read. */
    suspend fun watch() {
        while (true) {
            look()
            if (reading !is BookReading.Reading) return
            delay(LOOK_EVERY)
            if (++looks % LOOKS_PER_LINE == 0) line++
        }
    }

    suspend fun again() {
        val failed = reading as? BookReading.Failed ?: return
        try {
            server.readAgain(failed.book)
        } catch (_: IOException) {
            return
        } catch (_: ServerError) {
            return
        }
        line = 0
        watch()
    }

    /** No connection: what it said stands, and it looks again. */
    private suspend fun look() {
        try {
            reading = server.readingOf(books)
        } catch (_: IOException) {
        } catch (_: ServerError) {
        }
    }

    private companion object {
        val LOOK_EVERY = 2.seconds
        /** The meeple says something else every 4 seconds: it isn't stuck. */
        const val LOOKS_PER_LINE = 2
    }
}
