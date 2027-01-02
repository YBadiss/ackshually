package app.ackshually.viewer.server

import java.io.File
import java.io.IOException
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.channels.trySendBlocking
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Call
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.coroutines.executeAsync

/** The server said no. [code] is its stable name for the problem (`wrong_code`…), when it has one. */
class ServerError(val status: Int, val code: String?, val params: JsonObject, val retryAfter: Int?) : Exception("The server answered $status ${code.orEmpty()}")

/** The sign-in is over: ended somewhere else, or a year without use. For whoever was waiting, a call that failed. */
class SignedOut : IOException("Signed out")

/** Newer servers may say more; what we say is said in full, usual values too. */
val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
}

private val client = OkHttpClient.Builder()
    // A question can be thought about for a while before its first word.
    .readTimeout(120, TimeUnit.SECONDS)
    .build()

/**
 * The ackshually server (`Server/README.md`), which keeps the accounts, games, books and answers. Each call carries a
 * one-hour session ([Sessions]); one the server no longer knows is replaced once.
 */
class Server(private val base: String, val sessions: Sessions, private val http: OkHttpClient = client) {
    suspend fun get(path: String): JsonObject = call(path, null)

    suspend fun post(path: String, body: JsonElement): JsonObject = call(path, body)

    /** The reply as it is: a sound. */
    suspend fun bytes(path: String, body: JsonElement): ByteArray = answered(path, body).use { withContext(Dispatchers.IO) { it.body.bytes() } }

    private suspend fun call(path: String, body: JsonElement?): JsonObject =
        answered(path, body).use { it.readObject() }

    /** Into [file], whole or not at all. */
    suspend fun download(path: String, file: File) = answered(path, null).use { response ->
        withContext(Dispatchers.IO) {
            file.parentFile?.mkdirs()
            val part = File.createTempFile(file.name, null, file.parentFile)
            try {
                part.outputStream().use { response.body.byteStream().copyTo(it) }
                if (!part.renameTo(file)) throw IOException("Couldn't keep ${file.name}")
            } finally {
                part.delete()
            }
        }
    }

    /** The reply's JSON objects, one per line, as they arrive. Nobody listening any more ends the call. */
    fun lines(path: String, body: JsonElement): Flow<JsonObject> = callbackFlow {
        lateinit var call: Call
        val response = answered(path, body) { call = it }
        launch(Dispatchers.IO) {
            try {
                response.use { r ->
                    val source = r.body.source()
                    while (true) {
                        val line = source.readUtf8Line() ?: break
                        if (line.isNotEmpty()) trySendBlocking(json.parseToJsonElement(line).jsonObject)
                    }
                }
                close()
            } catch (e: IOException) {
                close(e)
            }
        }
        awaitClose { call.cancel() }
    }

    private suspend fun answered(path: String, body: JsonElement?, onCall: (Call) -> Unit = {}): Response {
        suspend fun send(token: String) = http.newCall(request(base + path, body, token)).also(onCall).executeAsync()
        val token = sessions.token()
        val first = send(token)
        if (first.code != 401) return first.orThrow()
        first.close()
        sessions.forget(token)
        return send(sessions.token()).orThrow()
    }
}

/** The account's routes, for signing in: no session yet. */
class SignInServer(private val base: String, private val http: OkHttpClient = client) {
    suspend fun post(path: String, body: JsonElement): JsonObject = http.newCall(request(base + path, body, null)).executeAsync().orThrow().use {
        it.readObject()
    }
}

/** Nothing said (204) is an empty object. */
private suspend fun Response.readObject(): JsonObject = withContext(Dispatchers.IO) {
    body.string().let { if (it.isBlank()) JsonObject(emptyMap()) else json.parseToJsonElement(it).jsonObject }
}

private fun request(url: String, body: JsonElement?, token: String?): Request = Request.Builder().url(url).apply {
    if (token != null) header("Authorization", "Bearer $token")
    // A new account's Chess comes in this language.
    header("Accept-Language", Locale.getDefault().toLanguageTag())
    if (body != null) post(body.toString().toRequestBody("application/json".toMediaType()))
}.build()

private suspend fun Response.orThrow(): Response {
    if (isSuccessful) return this
    val error = use {
        withContext(Dispatchers.IO) { runCatching { json.parseToJsonElement(it.body.string()).jsonObject["error"]?.jsonObject }.getOrNull() }
    }
    throw ServerError(
        status = code,
        code = error?.get("code")?.jsonPrimitive?.content,
        params = error?.get("params") as? JsonObject ?: JsonObject(emptyMap()),
        retryAfter = header("Retry-After")?.toIntOrNull(),
    )
}
