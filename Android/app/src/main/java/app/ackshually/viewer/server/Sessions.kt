package app.ackshually.viewer.server

import java.time.Duration
import java.time.Instant
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** Who is signed in on this phone. [refreshToken] is the long-lived proof, never shown or logged. */
data class SignIn(val email: String, val refreshToken: String)

/** Where the sign-in is kept between launches. */
interface SignInStore {
    var signIn: SignIn?
}

/** The server's one-hour sessions, in memory only, exchanged for the sign-in. Several calls at once share one exchange. */
class Sessions(private val server: SignInServer, private val store: SignInStore, private val now: () -> Instant = Instant::now) {
    /** The server ended the sign-in: the app asks to sign in again. */
    var onSignedOut: () -> Unit = {}

    private class Session(val token: String, val expires: Instant)

    private val exchange = Mutex()
    private var session: Session? = null

    suspend fun token(): String = exchange.withLock {
        session?.takeIf { Duration.between(now(), it.expires) > MARGIN }?.token ?: refresh()
    }

    private suspend fun refresh(): String {
        val signIn = store.signIn ?: throw SignedOut()
        val reply = try {
            server.post("/v1/auth/refresh", buildJsonObject { put("refreshToken", signIn.refreshToken) })
        } catch (e: ServerError) {
            if (e.status != 401) throw e
            onSignedOut()
            throw SignedOut()
        }
        val fresh = Session(reply.getValue("token").jsonPrimitive.content, Instant.parse(reply.getValue("expiresAt").jsonPrimitive.content))
        session = fresh
        return fresh.token
    }

    /** The server doesn't know this one any more. */
    suspend fun forget(token: String) = exchange.withLock { if (session?.token == token) session = null }

    /** Someone else may sign in next. */
    suspend fun end() = exchange.withLock { session = null }

    private companion object {
        val MARGIN: Duration = Duration.ofMinutes(1)
    }
}
