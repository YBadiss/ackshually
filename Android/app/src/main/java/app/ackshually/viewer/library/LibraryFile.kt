package app.ackshually.viewer.library

import app.ackshually.viewer.answer.Quote
import app.ackshually.viewer.server.json
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerializationException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

/** An account's games on this phone. [known]: as the server last said. [unsaved]: changes it doesn't have yet. [quotes]: where those of an answer are, by question. */
@Serializable
data class KeptLibrary(val known: Changes, val unsaved: List<JsonObject> = emptyList(), val quotes: Map<String, List<Quote>> = emptyMap())

/** Where each account's games are kept between launches. */
interface LibraryStore {
    /** Null: none yet, or it can't be read; the server has them. */
    suspend fun read(account: String): KeptLibrary?
    suspend fun write(account: String, kept: KeptLibrary)
    suspend fun delete(account: String)
}

/** A file for each account, so that nobody finds someone else's games. */
class LibraryFiles(private val folder: File) : LibraryStore {
    override suspend fun read(account: String): KeptLibrary? = withContext(Dispatchers.IO) {
        try {
            json.decodeFromString<KeptLibrary>(file(account).readText())
        } catch (_: IOException) {
            null
        } catch (_: SerializationException) {
            null
        }
    }

    /** Whole or not at all: the app can be closed at any time. */
    override suspend fun write(account: String, kept: KeptLibrary) = withContext(Dispatchers.IO) {
        folder.mkdirs()
        val part = File(folder, "${file(account).name}.part")
        try {
            part.writeText(json.encodeToString(kept))
            part.renameTo(file(account))
        } catch (_: IOException) {
            // No room left: the server has what was sent.
            part.delete()
        }
        Unit
    }

    override suspend fun delete(account: String) = withContext(Dispatchers.IO) { file(account).delete(); Unit }

    /** Without the email in its name. */
    private fun file(account: String) =
        File(folder, MessageDigest.getInstance("SHA-256").digest(account.lowercase().toByteArray()).joinToString("") { "%02x".format(it) } + ".json")
}
