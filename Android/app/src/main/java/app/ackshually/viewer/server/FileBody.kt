package app.ackshually.viewer.server

import java.io.File
import okhttp3.MediaType
import okhttp3.RequestBody
import okio.BufferedSink
import okio.source

/** A file on its way to the server. [onSent]: how much of it has left, from 0 to 1. */
class FileBody(private val file: File, private val type: MediaType, private val onSent: (Float) -> Unit) : RequestBody() {
    override fun contentType() = type

    override fun contentLength() = file.length()

    override fun writeTo(sink: BufferedSink) = file.source().use { source ->
        val length = contentLength().coerceAtLeast(1)
        var sent = 0L
        while (true) {
            val read = source.read(sink.buffer, PART)
            if (read < 0) break
            sink.emitCompleteSegments()
            sent += read
            onSent(sent.toFloat() / length)
        }
    }

    private companion object {
        const val PART = 64L * 1024
    }
}
